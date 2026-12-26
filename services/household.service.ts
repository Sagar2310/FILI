import { z } from "zod";
import { requireSessionClient } from "@/lib/supabase/client";
import type { Database, Json } from "@/types/database";

export type HouseholdRow = Database["public"]["Tables"]["households"]["Row"];
export type HouseholdInvitationRow =
  Database["public"]["Tables"]["household_invitations"]["Row"];
export type HouseholdPermissionsRow =
  Database["public"]["Tables"]["household_member_permissions"]["Row"];
export type SharedMealPlanRow =
  Database["public"]["Tables"]["household_shared_meal_plans"]["Row"];
export type GroceryListRow =
  Database["public"]["Tables"]["household_grocery_lists"]["Row"];
export type GroceryItemRow =
  Database["public"]["Tables"]["household_grocery_items"]["Row"];

export type GroceryCategory = GroceryItemRow["category"];

export const GROCERY_CATEGORIES: readonly GroceryCategory[] = [
  "Produce",
  "Protein",
  "Dairy",
  "Grains",
  "Pantry",
  "Other",
];

export interface SharedMealEntry {
  dayLabel: string;
  mealSlot: "breakfast" | "lunch" | "snack" | "dinner";
  name: string;
  servingSize?: string;
}

export interface HouseholdMemberCardData {
  user_id: string;
  role: "owner" | "admin" | "member";
  relationship_label: string | null;
  joined_at: string;
  is_self: boolean;
  display_name: string;
  share_display_name: boolean;
  share_fitness_goal: boolean;
  share_meal_plan: boolean;
  share_workout_summary: boolean;
  share_tracking_summary: boolean;
  shared_goal_focus: string | null;
  shared_experience_level: string | null;
  completed_workouts_7d: number | null;
  active_days_7d: number | null;
}

export interface PendingInvitationItem {
  id: string;
  household_id: string;
  household_name: string;
  household_description: string | null;
  invited_email: string;
  role: string;
  relationship_label: string | null;
  inviter_name: string;
  expires_at: string;
  created_at: string;
}

export interface HydratedGroceryList extends GroceryListRow {
  items: GroceryItemRow[];
}

export interface HouseholdSnapshot {
  households: HouseholdRow[];
  activeHousehold: HouseholdRow | null;
  pendingInvitations: PendingInvitationItem[];
  members: HouseholdMemberCardData[];
  sentInvitations: HouseholdInvitationRow[];
  myPermissions: HouseholdPermissionsRow | null;
  sharedMealPlans: SharedMealPlanRow[];
  groceryLists: HydratedGroceryList[];
  currentUserRole: "owner" | "admin" | "member" | null;
}

const EmailSchema = z.string().trim().email("Enter a valid email address.").max(254);

export function parseSharedMealsJson(raw: Json): SharedMealEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: SharedMealEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    if (!name) continue;
    const rawSlot = typeof rec.mealSlot === "string" ? rec.mealSlot : "lunch";
    const mealSlot =
      rawSlot === "breakfast" ||
      rawSlot === "lunch" ||
      rawSlot === "snack" ||
      rawSlot === "dinner"
        ? rawSlot
        : "lunch";
    entries.push({
      dayLabel: typeof rec.dayLabel === "string" ? rec.dayLabel : "Shared",
      mealSlot,
      name,
      servingSize:
        typeof rec.servingSize === "string" && rec.servingSize.trim()
          ? rec.servingSize.trim()
          : undefined,
    });
  }
  return entries;
}

async function requireAuth() {
  return requireSessionClient("Sign in required to access household mode.");
}

export const householdService = {
  async loadSnapshot(preferredHouseholdId?: string | null): Promise<HouseholdSnapshot> {
    const { client, user } = await requireAuth();

    const [householdsRes, pendingRes] = await Promise.all([
      client.from("households").select("*").order("created_at", { ascending: true }),
      client.rpc("get_my_pending_invitations"),
    ]);

    if (householdsRes.error) {
      throw new Error(
        "Unable to load households. Ensure supabase/migrations/0008_household_mode.sql has been applied.",
      );
    }

    const households = householdsRes.data ?? [];
    const pendingInvitations: PendingInvitationItem[] = pendingRes.error
      ? []
      : (pendingRes.data ?? []);

    const activeHousehold =
      (preferredHouseholdId
        ? households.find((h) => h.id === preferredHouseholdId)
        : null) ??
      households[0] ??
      null;

    if (!activeHousehold) {
      return {
        households: [],
        activeHousehold: null,
        pendingInvitations,
        members: [],
        sentInvitations: [],
        myPermissions: null,
        sharedMealPlans: [],
        groceryLists: [],
        currentUserRole: null,
      };
    }

    const [
      membersRes,
      permsRes,
      sentInvRes,
      sharedMealsRes,
      groceryListsRes,
      groceryItemsRes,
    ] = await Promise.all([
      client.rpc("get_household_member_directory", {
        p_household_id: activeHousehold.id,
      }),
      client
        .from("household_member_permissions")
        .select("*")
        .eq("household_id", activeHousehold.id)
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("household_invitations")
        .select("*")
        .eq("household_id", activeHousehold.id)
        .order("created_at", { ascending: false }),
      client
        .from("household_shared_meal_plans")
        .select("*")
        .eq("household_id", activeHousehold.id)
        .order("updated_at", { ascending: false }),
      client
        .from("household_grocery_lists")
        .select("*")
        .eq("household_id", activeHousehold.id)
        .order("updated_at", { ascending: false }),
      client
        .from("household_grocery_items")
        .select("*")
        .eq("household_id", activeHousehold.id)
        .order("checked", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);

    const members: HouseholdMemberCardData[] = membersRes.error
      ? []
      : (membersRes.data ?? []);
    const selfMember = members.find((m) => m.is_self);
    const items = groceryItemsRes.error ? [] : groceryItemsRes.data ?? [];
    const itemsByList = new Map<string, GroceryItemRow[]>();
    for (const item of items) {
      const list = itemsByList.get(item.list_id) ?? [];
      list.push(item);
      itemsByList.set(item.list_id, list);
    }

    const groceryLists: HydratedGroceryList[] = (
      groceryListsRes.error ? [] : groceryListsRes.data ?? []
    ).map((list) => ({
      ...list,
      items: itemsByList.get(list.id) ?? [],
    }));

    return {
      households,
      activeHousehold,
      pendingInvitations,
      members,
      sentInvitations: sentInvRes.error ? [] : sentInvRes.data ?? [],
      myPermissions: permsRes.error ? null : permsRes.data,
      sharedMealPlans: sharedMealsRes.error ? [] : sharedMealsRes.data ?? [],
      groceryLists,
      currentUserRole: selfMember?.role ?? null,
    };
  },

  async createHousehold(input: {
    name: string;
    description?: string;
  }): Promise<string> {
    const { client } = await requireAuth();
    const cleanName = input.name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      throw new Error("Household name must be between 2 and 80 characters.");
    }
    const { data, error } = await client.rpc("create_household", {
      p_name: cleanName,
      p_description: input.description?.trim() || null,
    });
    if (error || !data) {
      throw new Error(error?.message || "Could not create household.");
    }
    return data;
  },

  async deleteHousehold(householdId: string): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client
      .from("households")
      .delete()
      .eq("id", householdId)
      .eq("owner_id", user.id);
    if (error) {
      throw new Error("Only the household owner can delete this household.");
    }
  },

  async inviteMember(input: {
    householdId: string;
    email: string;
    role: "admin" | "member";
    relationshipLabel?: string;
  }): Promise<HouseholdInvitationRow> {
    const { client, user } = await requireAuth();
    const parsedEmail = EmailSchema.safeParse(input.email);
    if (!parsedEmail.success) {
      throw new Error(parsedEmail.error.issues[0]?.message || "Invalid email.");
    }
    const normalizedEmail = parsedEmail.data.toLowerCase();
    if (user.email && user.email.toLowerCase() === normalizedEmail) {
      throw new Error("You are already a member of this household.");
    }

    const { data, error } = await client
      .from("household_invitations")
      .insert({
        household_id: input.householdId,
        invited_email: normalizedEmail,
        invited_by: user.id,
        role: input.role,
        relationship_label: input.relationshipLabel?.trim().slice(0, 40) || null,
        status: "pending",
      })
      .select("*")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        throw new Error("A pending invitation already exists for that email.");
      }
      throw new Error(
        error?.message || "Could not send invitation. Check admin permissions.",
      );
    }
    return data;
  },

  async revokeInvitation(invitationId: string, householdId: string): Promise<void> {
    const { client } = await requireAuth();
    const { error } = await client
      .from("household_invitations")
      .update({ status: "revoked" })
      .eq("id", invitationId)
      .eq("household_id", householdId);
    if (error) {
      throw new Error("Could not revoke invitation.");
    }
  },

  async respondToInvitation(
    invitationId: string,
    action: "accept" | "reject",
  ): Promise<string> {
    const { client } = await requireAuth();
    const { data, error } = await client.rpc("respond_to_household_invitation", {
      p_invitation_id: invitationId,
      p_action: action,
    });
    if (error || !data) {
      throw new Error(error?.message || "Could not respond to invitation.");
    }
    return data;
  },

  async leaveOrRemoveMember(householdId: string, targetUserId: string): Promise<void> {
    const { client } = await requireAuth();
    const { error } = await client.rpc("leave_or_remove_household_member", {
      p_household_id: householdId,
      p_target_user_id: targetUserId,
    });
    if (error) {
      throw new Error(error.message || "Could not update household membership.");
    }
  },

  async updateMyPermissions(
    householdId: string,
    patch: Partial<
      Pick<
        HouseholdPermissionsRow,
        | "share_display_name"
        | "share_fitness_goal"
        | "share_meal_plan"
        | "share_workout_summary"
        | "share_tracking_summary"
      >
    >,
  ): Promise<HouseholdPermissionsRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("household_member_permissions")
      .update(patch)
      .eq("household_id", householdId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not update privacy permissions.");
    }
    return data;
  },

  async shareMealPlan(input: {
    householdId: string;
    sourceMealPlanId?: string | null;
    title: string;
    description?: string;
    servings: number;
    meals: SharedMealEntry[];
  }): Promise<SharedMealPlanRow> {
    const { client, user } = await requireAuth();
    const cleanTitle = input.title.trim();
    if (cleanTitle.length < 2) {
      throw new Error("Enter a title for the shared meal plan.");
    }
    if (input.meals.length === 0) {
      throw new Error("Add at least one meal to share.");
    }

    const { data, error } = await client
      .from("household_shared_meal_plans")
      .insert({
        household_id: input.householdId,
        shared_by_user_id: user.id,
        source_meal_plan_id: input.sourceMealPlanId ?? null,
        title: cleanTitle.slice(0, 120),
        description: input.description?.trim().slice(0, 400) || null,
        servings: Math.max(1, Math.min(20, Math.round(input.servings))),
        meals_json: input.meals as unknown as Json,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(
        "Enable meal plan sharing permission in your privacy settings before sharing a plan.",
      );
    }
    return data;
  },

  async deleteSharedMealPlan(id: string, householdId: string): Promise<void> {
    const { client } = await requireAuth();
    const { error } = await client
      .from("household_shared_meal_plans")
      .delete()
      .eq("id", id)
      .eq("household_id", householdId);
    if (error) {
      throw new Error("Could not remove shared meal plan.");
    }
  },

  async createGroceryList(input: {
    householdId: string;
    title: string;
    notes?: string;
  }): Promise<GroceryListRow> {
    const { client, user } = await requireAuth();
    const cleanTitle = input.title.trim();
    if (cleanTitle.length < 2) {
      throw new Error("List title must be at least 2 characters.");
    }

    const { data, error } = await client
      .from("household_grocery_lists")
      .insert({
        household_id: input.householdId,
        title: cleanTitle.slice(0, 100),
        notes: input.notes?.trim().slice(0, 300) || null,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not create grocery list.");
    }
    return data;
  },

  async deleteGroceryList(listId: string, householdId: string): Promise<void> {
    const { client } = await requireAuth();
    const { error } = await client
      .from("household_grocery_lists")
      .delete()
      .eq("id", listId)
      .eq("household_id", householdId);
    if (error) {
      throw new Error("Could not delete grocery list.");
    }
  },

  async addGroceryItem(input: {
    listId: string;
    householdId: string;
    name: string;
    quantity?: string;
    category: GroceryCategory;
  }): Promise<GroceryItemRow> {
    const { client, user } = await requireAuth();
    const cleanName = input.name.trim();
    if (!cleanName) {
      throw new Error("Enter an item name.");
    }

    const { data, error } = await client
      .from("household_grocery_items")
      .insert({
        list_id: input.listId,
        household_id: input.householdId,
        name: cleanName.slice(0, 120),
        quantity: input.quantity?.trim().slice(0, 40) || null,
        category: input.category,
        checked: false,
        added_by: user.id,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not add grocery item.");
    }
    return data;
  },

  async toggleGroceryItem(
    itemId: string,
    householdId: string,
    checked: boolean,
  ): Promise<void> {
    const { client } = await requireAuth();
    const { error } = await client
      .from("household_grocery_items")
      .update({ checked })
      .eq("id", itemId)
      .eq("household_id", householdId);
    if (error) {
      throw new Error("Could not update grocery item.");
    }
  },

  async deleteGroceryItem(itemId: string, householdId: string): Promise<void> {
    const { client } = await requireAuth();
    const { error } = await client
      .from("household_grocery_items")
      .delete()
      .eq("id", itemId)
      .eq("household_id", householdId);
    if (error) {
      throw new Error("Could not remove grocery item.");
    }
  },
};
