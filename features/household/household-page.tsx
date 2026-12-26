import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Loader2,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PreviewNotice } from "@/components/ui/preview-notice";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  SharedGroceryListsView,
  SharedMealPlansView,
} from "@/features/household/household-shared-views";
import { buildPreviewHouseholdSnapshot } from "@/features/household/preview-household";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import { GOAL_LABELS } from "@/lib/onboarding/validation";
import {
  householdService,
  parseSharedMealsJson,
  type GroceryCategory,
  type HouseholdPermissionsRow,
  type HouseholdSnapshot,
  type SharedMealEntry,
  type SharedMealPlanRow,
} from "@/services/household.service";
import { nutritionService } from "@/services/nutrition.service";
import { cn } from "@/lib/utils";

const PERMISSION_FIELDS: Array<{
  key: keyof Pick<
    HouseholdPermissionsRow,
    | "share_display_name"
    | "share_fitness_goal"
    | "share_meal_plan"
    | "share_workout_summary"
    | "share_tracking_summary"
  >;
  label: string;
  description: string;
}> = [
  {
    key: "share_display_name",
    label: "Display name on member card",
    description: "Shows your profile name instead of \"Private member\" to household members.",
  },
  {
    key: "share_fitness_goal",
    label: "Primary fitness goal & experience",
    description: "Shares only your goal label and level (never weight, height, age, or injuries).",
  },
  {
    key: "share_meal_plan",
    label: "Shared meal plan snapshots",
    description: "Allows you to publish selected meal plans to the shared household tab. Turning this off hides your shared plans.",
  },
  {
    key: "share_workout_summary",
    label: "Weekly completed workout count",
    description: "Shares only how many sessions you completed in the last 7 days (never exercises or plan details).",
  },
  {
    key: "share_tracking_summary",
    label: "Weekly active tracking days count",
    description: "Shares only your 7-day active day count (never calories, macros, water, weight, or sleep logs).",
  },
];

function HouseholdSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading household">
      <div className="h-9 w-64 animate-pulse rounded-md bg-muted" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="h-44 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-44 animate-pulse rounded-xl border border-border bg-card" />
      </div>
    </div>
  );
}

export default function HouseholdPage() {
  const { navigate } = useAppRoute();
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("members");
  const [snapshot, setSnapshot] = useState<HouseholdSnapshot>(() =>
    buildPreviewHouseholdSnapshot(),
  );
  const [loading, setLoading] = useState(isLive);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create household form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  // Invite form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"member" | "admin">("member");
  const [inviteRel, setInviteRel] = useState("Partner");

  const loadHousehold = useCallback(
    async (preferredId?: string | null) => {
      if (!isLive) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const data = await householdService.loadSnapshot(
          preferredId ?? selectedHouseholdId,
        );
        setSnapshot(data);
        if (data.activeHousehold) {
          setSelectedHouseholdId(data.activeHousehold.id);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load household details.",
        );
      } finally {
        setLoading(false);
      }
    },
    [isLive, selectedHouseholdId],
  );

  useEffect(() => {
    if (!isLive) {
      setLoading(false);
      return;
    }
    void loadHousehold();
  }, [isLive, loadHousehold]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setError(null);
  };

  const handleCreateHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) {
      setError("Household name must be at least 2 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        const id = await householdService.createHousehold({
          name: newName.trim(),
          description: newDesc.trim() || undefined,
        });
        setNewName("");
        setNewDesc("");
        setShowCreateForm(false);
        setSelectedHouseholdId(id);
        await loadHousehold(id);
        flashNotice("Household created. All personal records stay private by default.");
      } else {
        const now = new Date().toISOString();
        const id = `preview-hh-${Date.now()}`;
        const created = {
          id,
          name: newName.trim(),
          description: newDesc.trim() || null,
          owner_id: "preview-user-1",
          created_at: now,
          updated_at: now,
        };
        setSnapshot((prev) => ({
          ...prev,
          households: [...prev.households, created],
          activeHousehold: created,
        }));
        setNewName("");
        setNewDesc("");
        setShowCreateForm(false);
        flashNotice("Preview household created locally.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create household.");
    } finally {
      setSaving(false);
    }
  };

  const handleRespondInvite = async (
    invitationId: string,
    action: "accept" | "reject",
  ) => {
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        const householdId = await householdService.respondToInvitation(
          invitationId,
          action,
        );
        await loadHousehold(action === "accept" ? householdId : selectedHouseholdId);
        flashNotice(
          action === "accept"
            ? "Invitation accepted. Your health data remains private until you choose to share."
            : "Invitation declined.",
        );
      } else {
        setSnapshot((prev) => ({
          ...prev,
          pendingInvitations: prev.pendingInvitations.filter(
            (i) => i.id !== invitationId,
          ),
        }));
        flashNotice(
          action === "accept"
            ? "Preview invitation accepted."
            : "Preview invitation declined.",
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not respond to invitation.");
    } finally {
      setSaving(false);
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.inviteMember({
          householdId: snapshot.activeHousehold.id,
          email: inviteEmail.trim(),
          role: inviteRole,
          relationshipLabel: inviteRel.trim() || undefined,
        });
        setInviteEmail("");
        await loadHousehold(snapshot.activeHousehold.id);
        flashNotice(
          "Invitation saved. When they sign in with that exact email, they can accept or decline it here.",
        );
      } else {
        const now = new Date().toISOString();
        setSnapshot((prev) => ({
          ...prev,
          sentInvitations: [
            {
              id: `preview-inv-${Date.now()}`,
              household_id: prev.activeHousehold!.id,
              invited_email: inviteEmail.trim().toLowerCase(),
              invited_by: "preview-user-1",
              role: inviteRole,
              relationship_label: inviteRel.trim() || null,
              status: "pending",
              expires_at: new Date(Date.now() + 14 * 86400000).toISOString(),
              responded_at: null,
              created_at: now,
            },
            ...prev.sentInvitations,
          ],
        }));
        setInviteEmail("");
        flashNotice("Preview invitation added.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send invitation.");
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeInvite = async (invitationId: string) => {
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.revokeInvitation(
          invitationId,
          snapshot.activeHousehold.id,
        );
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        setSnapshot((prev) => ({
          ...prev,
          sentInvitations: prev.sentInvitations.map((i) =>
            i.id === invitationId ? { ...i, status: "revoked" } : i,
          ),
        }));
      }
      flashNotice("Invitation revoked.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke invitation.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveOrLeave = async (targetUserId: string, isSelf: boolean) => {
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.leaveOrRemoveMember(
          snapshot.activeHousehold.id,
          targetUserId,
        );
        await loadHousehold(isSelf ? null : snapshot.activeHousehold.id);
      } else {
        setSnapshot((prev) => ({
          ...prev,
          members: prev.members.filter((m) => m.user_id !== targetUserId),
        }));
      }
      flashNotice(isSelf ? "You left the household." : "Member removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update membership.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePermission = async (
    key: keyof Pick<
      HouseholdPermissionsRow,
      | "share_display_name"
      | "share_fitness_goal"
      | "share_meal_plan"
      | "share_workout_summary"
      | "share_tracking_summary"
    >,
  ) => {
    if (!snapshot.activeHousehold || !snapshot.myPermissions) return;
    const nextVal = !snapshot.myPermissions[key];
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.updateMyPermissions(snapshot.activeHousehold.id, {
          [key]: nextVal,
        });
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        setSnapshot((prev) => ({
          ...prev,
          myPermissions: prev.myPermissions
            ? { ...prev.myPermissions, [key]: nextVal }
            : null,
          members: prev.members.map((m) =>
            m.is_self ? { ...m, [key]: nextVal } : m,
          ),
        }));
      }
      flashNotice("Privacy permission updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update permission.");
    } finally {
      setSaving(false);
    }
  };

  const handleShareActivePlan = async () => {
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (!isLive) {
        flashNotice(
          "In live mode, this publishes a snapshot of your active Diet Planner meal plan with your consent.",
        );
        return;
      }
      const plan = await nutritionService.loadActivePlan();
      if (!plan || plan.days.length === 0) {
        throw new Error(
          "No active meal plan found in Diet Planner yet. Create a plan or add a custom shared plan.",
        );
      }
      const meals: SharedMealEntry[] = plan.days.flatMap((day) =>
        day.items.slice(0, 6).map((item) => ({
          dayLabel: day.day_label,
          mealSlot: item.meal_slot,
          name: item.name,
          servingSize: item.serving_size,
        })),
      );
      await householdService.shareMealPlan({
        householdId: snapshot.activeHousehold.id,
        sourceMealPlanId: plan.id,
        title: plan.name,
        description: plan.summary,
        servings: 2,
        meals: meals.slice(0, 28),
      });
      await loadHousehold(snapshot.activeHousehold.id);
      flashNotice("Snapshot of your active meal plan shared with the household.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share meal plan.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomMealPlan = async (input: {
    title: string;
    description?: string;
    servings: number;
    meals: SharedMealEntry[];
  }) => {
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.shareMealPlan({
          householdId: snapshot.activeHousehold.id,
          ...input,
        });
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        const now = new Date().toISOString();
        setSnapshot((prev) => ({
          ...prev,
          sharedMealPlans: [
            {
              id: `preview-smp-${Date.now()}`,
              household_id: prev.activeHousehold!.id,
              shared_by_user_id: "preview-user-1",
              source_meal_plan_id: null,
              title: input.title,
              description: input.description ?? null,
              servings: input.servings,
              meals_json: input.meals as unknown as SharedMealPlanRow["meals_json"],
              created_at: now,
              updated_at: now,
            },
            ...prev.sharedMealPlans,
          ],
        }));
      }
      flashNotice("Shared meal plan added.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSharedPlan = async (planId: string) => {
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.deleteSharedMealPlan(
          planId,
          snapshot.activeHousehold.id,
        );
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        setSnapshot((prev) => ({
          ...prev,
          sharedMealPlans: prev.sharedMealPlans.filter((p) => p.id !== planId),
        }));
      }
      flashNotice("Shared meal plan removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove shared plan.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddPlanToGrocery = async (plan: SharedMealPlanRow) => {
    if (!snapshot.activeHousehold) return;
    const meals = parseSharedMealsJson(plan.meals_json);
    if (meals.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        let targetListId = snapshot.groceryLists[0]?.id;
        if (!targetListId) {
          const list = await householdService.createGroceryList({
            householdId: snapshot.activeHousehold.id,
            title: `${plan.title} Groceries`,
          });
          targetListId = list.id;
        }
        await Promise.all(
          meals.slice(0, 12).map((meal) =>
            householdService.addGroceryItem({
              listId: targetListId!,
              householdId: snapshot.activeHousehold!.id,
              name: meal.name,
              quantity: meal.servingSize,
              category: "Other",
            }),
          ),
        );
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        const now = new Date().toISOString();
        setSnapshot((prev) => {
          const lists = [...prev.groceryLists];
          if (lists.length === 0) return prev;
          const first = lists[0];
          const newItems = meals.map((m, idx) => ({
            id: `preview-gi-${Date.now()}-${idx}`,
            list_id: first.id,
            household_id: first.household_id,
            name: m.name,
            quantity: m.servingSize ?? null,
            category: "Other" as GroceryCategory,
            checked: false,
            added_by: "preview-user-1",
            created_at: now,
            updated_at: now,
          }));
          lists[0] = { ...first, items: [...first.items, ...newItems] };
          return { ...prev, groceryLists: lists };
        });
      }
      setActiveTab("groceries");
      flashNotice(`Added ${meals.length} meal item(s) to your grocery list.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not copy items to grocery list.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateGroceryList = async (input: { title: string; notes?: string }) => {
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.createGroceryList({
          householdId: snapshot.activeHousehold.id,
          ...input,
        });
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        const now = new Date().toISOString();
        setSnapshot((prev) => ({
          ...prev,
          groceryLists: [
            {
              id: `preview-gl-${Date.now()}`,
              household_id: prev.activeHousehold!.id,
              title: input.title,
              notes: input.notes ?? null,
              created_by: "preview-user-1",
              created_at: now,
              updated_at: now,
              items: [],
            },
            ...prev.groceryLists,
          ],
        }));
      }
      flashNotice("Grocery list created.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGroceryList = async (listId: string) => {
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.deleteGroceryList(listId, snapshot.activeHousehold.id);
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        setSnapshot((prev) => ({
          ...prev,
          groceryLists: prev.groceryLists.filter((l) => l.id !== listId),
        }));
      }
      flashNotice("Grocery list deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete list.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddGroceryItem = async (input: {
    listId: string;
    name: string;
    quantity?: string;
    category: GroceryCategory;
  }) => {
    if (!snapshot.activeHousehold) return;
    setSaving(true);
    setError(null);
    try {
      if (isLive) {
        await householdService.addGroceryItem({
          householdId: snapshot.activeHousehold.id,
          ...input,
        });
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        const now = new Date().toISOString();
        setSnapshot((prev) => ({
          ...prev,
          groceryLists: prev.groceryLists.map((list) =>
            list.id === input.listId
              ? {
                  ...list,
                  items: [
                    ...list.items,
                    {
                      id: `preview-gi-${Date.now()}`,
                      list_id: list.id,
                      household_id: list.household_id,
                      name: input.name,
                      quantity: input.quantity ?? null,
                      category: input.category,
                      checked: false,
                      added_by: "preview-user-1",
                      created_at: now,
                      updated_at: now,
                    },
                  ],
                }
              : list,
          ),
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add item.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleGroceryItem = async (itemId: string, checked: boolean) => {
    if (!snapshot.activeHousehold) return;
    try {
      if (isLive) {
        await householdService.toggleGroceryItem(
          itemId,
          snapshot.activeHousehold.id,
          checked,
        );
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        setSnapshot((prev) => ({
          ...prev,
          groceryLists: prev.groceryLists.map((list) => ({
            ...list,
            items: list.items.map((item) =>
              item.id === itemId ? { ...item, checked } : item,
            ),
          })),
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update item.");
    }
  };

  const handleDeleteGroceryItem = async (itemId: string) => {
    if (!snapshot.activeHousehold) return;
    try {
      if (isLive) {
        await householdService.deleteGroceryItem(itemId, snapshot.activeHousehold.id);
        await loadHousehold(snapshot.activeHousehold.id);
      } else {
        setSnapshot((prev) => ({
          ...prev,
          groceryLists: prev.groceryLists.map((list) => ({
            ...list,
            items: list.items.filter((item) => item.id !== itemId),
          })),
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete item.");
    }
  };

  if (isLive && loading) {
    return <HouseholdSkeleton />;
  }

  const canAdmin =
    snapshot.currentUserRole === "owner" || snapshot.currentUserRole === "admin";
  const currentUserId = isLive ? user?.id ?? null : "preview-user-1";

  return (
    <div className="space-y-8">
      {/* Header & Personal/Shared Workspace Switcher */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Household &amp; Family Mode
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Coordinate shared meal plans and grocery lists while keeping each member&apos;s health profile strictly separate and private.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("/dashboard")}>
            Back to my profile
          </Button>
          {snapshot.activeHousehold && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCreateForm((v) => !v)}
            >
              <Plus className="h-4 w-4" />
              New household
            </Button>
          )}
          {isLive && (
            <Button variant="outline" size="sm" onClick={() => void loadHousehold()}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          )}
        </div>
      </div>

      {!isLive && (
        <PreviewNotice description="Showing isolated sample household data. Connect Supabase and run supabase/migrations/0008_household_mode.sql to create real households and send invitations." />
      )}

      {/* Privacy Guarantee Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 text-primary"
            />
            <div>
              <p className="text-sm font-medium text-foreground">
                Separate accounts, private by default
              </p>
              <p className="text-xs text-muted-foreground">
                Each family member uses their own sign-in identity. Personal weight, calories, protein, water, sleep, injuries, workouts, and AI coach chats are never visible to other household members.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => setActiveTab("privacy")}
          >
            <Lock className="h-3.5 w-3.5" />
            Privacy controls
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-border bg-accent/50 px-4 py-3 text-sm text-foreground">
          {notice}
        </div>
      )}

      {/* Incoming Pending Invitations */}
      {snapshot.pendingInvitations.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Pending household invitations</CardTitle>
            <CardDescription>
              Accepting adds you with all private health-sharing switches turned off by default.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border pt-0">
            {snapshot.pendingInvitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {inv.household_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Invited by {inv.inviter_name}
                    {inv.relationship_label ? ` · ${inv.relationship_label}` : ""} · Role:{" "}
                    {inv.role}
                  </p>
                  {inv.household_description && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {inv.household_description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    disabled={saving}
                    onClick={() => void handleRespondInvite(inv.id, "accept")}
                  >
                    <Check className="h-4 w-4" />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void handleRespondInvite(inv.id, "reject")}
                  >
                    <X className="h-4 w-4" />
                    Decline
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Create Household Form (when no household exists OR toggled open) */}
      {(!snapshot.activeHousehold || showCreateForm) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create a household</CardTitle>
            <CardDescription>
              Set up a private shared space for a couple or family. You can invite members with their own accounts after creating it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => void handleCreateHousehold(e)}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="hh-name">Household name</Label>
                  <Input
                    id="hh-name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Our Home"
                    maxLength={80}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hh-desc">Description (optional)</Label>
                  <Input
                    id="hh-desc"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Shared dinners and weekly grocery planning"
                    maxLength={240}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                {snapshot.activeHousehold && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCreateForm(false)}
                  >
                    Cancel
                  </Button>
                )}
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create household
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Active Household Workspace */}
      {snapshot.activeHousehold && (
        <div className="space-y-6">
          {/* Household selector if multiple */}
          {snapshot.households.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Active household:</span>
              {snapshot.households.map((hh) => (
                <button
                  key={hh.id}
                  type="button"
                  onClick={() => {
                    setSelectedHouseholdId(hh.id);
                    if (isLive) {
                      void loadHousehold(hh.id);
                    } else {
                      setSnapshot((prev) => ({ ...prev, activeHousehold: hh }));
                    }
                  }}
                  className={cn(
                    "whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    hh.id === snapshot.activeHousehold?.id
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {hh.name}
                </button>
              ))}
            </div>
          )}

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
              <TabsTrigger value="members" className="whitespace-nowrap">
                Members ({snapshot.members.length})
              </TabsTrigger>
              <TabsTrigger value="meals" className="whitespace-nowrap">
                Shared Meal Plans
              </TabsTrigger>
              <TabsTrigger value="groceries" className="whitespace-nowrap">
                Grocery Lists
              </TabsTrigger>
              <TabsTrigger value="privacy" className="whitespace-nowrap">
                Privacy Controls
              </TabsTrigger>
            </TabsList>

            {/* Members & Invitations Tab */}
            <TabsContent value="members" className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-foreground">
                  {snapshot.activeHousehold.name}
                </h2>
                {snapshot.activeHousehold.description && (
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {snapshot.activeHousehold.description}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {snapshot.members.map((member) => {
                  const goalLabel = member.shared_goal_focus
                    ? GOAL_LABELS[member.shared_goal_focus] ?? member.shared_goal_focus
                    : null;
                  const canRemove =
                    member.role !== "owner" &&
                    (member.is_self || canAdmin);

                  return (
                    <Card key={member.user_id}>
                      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 border-b border-border pb-4">
                        <div className="min-w-0">
                          <CardTitle className="truncate text-base">
                            {member.display_name}
                            {member.is_self ? " (You)" : ""}
                          </CardTitle>
                          <p className="mt-1 text-xs capitalize text-muted-foreground">
                            {member.role}
                            {member.relationship_label
                              ? ` · ${member.relationship_label}`
                              : ""}
                          </p>
                        </div>
                        {canRemove && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={saving}
                            onClick={() =>
                              void handleRemoveOrLeave(member.user_id, member.is_self)
                            }
                          >
                            <UserMinus className="h-4 w-4" />
                            {member.is_self ? "Leave" : "Remove"}
                          </Button>
                        )}
                      </CardHeader>

                      <CardContent className="divide-y divide-border pt-1 text-sm">
                        <div className="flex items-center justify-between py-2.5">
                          <span className="text-muted-foreground">Fitness goal</span>
                          <span className="text-xs font-medium text-foreground">
                            {member.is_self || member.share_fitness_goal
                              ? goalLabel || "Not set yet"
                              : "Private"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <span className="text-muted-foreground">Workouts (7d)</span>
                          <span className="font-mono text-xs tabular-nums text-foreground">
                            {member.is_self || member.share_workout_summary
                              ? member.completed_workouts_7d != null
                                ? `${member.completed_workouts_7d} completed`
                                : "—"
                              : "Private"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <span className="text-muted-foreground">Active days (7d)</span>
                          <span className="font-mono text-xs tabular-nums text-foreground">
                            {member.is_self || member.share_tracking_summary
                              ? member.active_days_7d != null
                                ? `${member.active_days_7d} / 7`
                                : "—"
                              : "Private"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-2.5">
                          <span className="text-muted-foreground">Private logs</span>
                          <span className="text-xs text-muted-foreground">
                            {member.is_self ? "Visible only to you" : "Always private"}
                          </span>
                        </div>
                      </CardContent>

                      {member.is_self && (
                        <div className="flex flex-wrap gap-2 border-t border-border px-6 py-3">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate("/dashboard/workouts")}
                          >
                            My workouts
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate("/dashboard/nutrition")}
                          >
                            My diet plan
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate("/dashboard/tracker")}
                          >
                            My tracker
                          </Button>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>

              {/* Invite Family Member (Admin / Owner only) */}
              {canAdmin && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Invite a family member</CardTitle>
                    <CardDescription>
                      Enter the email address of their separate FILI account. They must accept the invitation before joining.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <form
                      onSubmit={(e) => void handleInviteMember(e)}
                      className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="space-y-1.5 sm:col-span-5">
                        <Label htmlFor="invite-email">Member email</Label>
                        <Input
                          id="invite-email"
                          type="email"
                          required
                          placeholder="partner@example.com"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-3">
                        <Label htmlFor="invite-rel">Relationship</Label>
                        <Input
                          id="invite-rel"
                          placeholder="Partner, Spouse, Parent"
                          value={inviteRel}
                          onChange={(e) => setInviteRel(e.target.value)}
                          maxLength={40}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="invite-role">Role</Label>
                        <select
                          id="invite-role"
                          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={inviteRole}
                          onChange={(e) =>
                            setInviteRole(e.target.value as "member" | "admin")
                          }
                        >
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>
                      <Button
                        type="submit"
                        className="sm:col-span-2"
                        disabled={saving || !inviteEmail.trim()}
                      >
                        <Mail className="h-4 w-4" />
                        Invite
                      </Button>
                    </form>

                    {snapshot.sentInvitations.length > 0 && (
                      <div className="border-t border-border pt-4">
                        <p className="mb-2 text-xs font-medium text-muted-foreground">
                          Invitations sent
                        </p>
                        <ul className="divide-y divide-border text-sm">
                          {snapshot.sentInvitations.map((inv) => (
                            <li
                              key={inv.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                            >
                              <div>
                                <p className="text-sm font-medium text-foreground">
                                  {inv.invited_email}
                                </p>
                                <p className="text-xs capitalize text-muted-foreground">
                                  {inv.status} · {inv.role}
                                  {inv.relationship_label
                                    ? ` · ${inv.relationship_label}`
                                    : ""}
                                </p>
                              </div>
                              {inv.status === "pending" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={saving}
                                  onClick={() => void handleRevokeInvite(inv.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Revoke
                                </Button>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Shared Meal Plans Tab */}
            <TabsContent value="meals">
              <SharedMealPlansView
                plans={snapshot.sharedMealPlans}
                members={snapshot.members}
                currentUserId={currentUserId}
                canAdmin={canAdmin}
                hasShareConsent={Boolean(snapshot.myPermissions?.share_meal_plan)}
                saving={saving}
                onEnableConsent={() => setActiveTab("privacy")}
                onShareActivePlan={handleShareActivePlan}
                onCreateCustomPlan={handleCreateCustomMealPlan}
                onDeletePlan={handleDeleteSharedPlan}
                onAddPlanToGrocery={handleAddPlanToGrocery}
              />
            </TabsContent>

            {/* Grocery Lists Tab */}
            <TabsContent value="groceries">
              <SharedGroceryListsView
                lists={snapshot.groceryLists}
                saving={saving}
                onCreateList={handleCreateGroceryList}
                onDeleteList={handleDeleteGroceryList}
                onAddItem={handleAddGroceryItem}
                onToggleItem={handleToggleGroceryItem}
                onDeleteItem={handleDeleteGroceryItem}
              />
            </TabsContent>

            {/* Privacy Controls Tab */}
            <TabsContent value="privacy">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Users className="h-4 w-4 text-primary" />
                    My sharing permissions in {snapshot.activeHousehold.name}
                  </CardTitle>
                  <CardDescription>
                    Every permission applies only to your own account and is enforced at the database level. Body weight, height, age, injuries, meal logs, water logs, sleep logs, workout details, and AI coach chats always stay private.
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border pt-0">
                  {PERMISSION_FIELDS.map((field) => {
                    const enabled = Boolean(snapshot.myPermissions?.[field.key]);
                    return (
                      <div
                        key={field.key}
                        className="flex items-start justify-between gap-4 py-4"
                      >
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium text-foreground">
                            {field.label}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {field.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={field.label}
                          disabled={saving}
                          onClick={() => void handleTogglePermission(field.key)}
                          className={cn(
                            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 cursor-pointer",
                            enabled ? "bg-primary" : "bg-muted-foreground/30",
                          )}
                        >
                          <span
                            className={cn(
                              "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform",
                              enabled ? "translate-x-5" : "translate-x-0.5",
                            )}
                          />
                        </button>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
