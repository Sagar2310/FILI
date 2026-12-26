import { useState } from "react";
import { Check, Loader2, Plus, ShoppingBasket, Trash2, Utensils } from "lucide-react";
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
import {
  GROCERY_CATEGORIES,
  parseSharedMealsJson,
  type GroceryCategory,
  type HouseholdMemberCardData,
  type HydratedGroceryList,
  type SharedMealEntry,
  type SharedMealPlanRow,
} from "@/services/household.service";
import { cn } from "@/lib/utils";

interface SharedMealPlansViewProps {
  plans: SharedMealPlanRow[];
  members: HouseholdMemberCardData[];
  currentUserId: string | null;
  canAdmin: boolean;
  hasShareConsent: boolean;
  saving: boolean;
  onEnableConsent: () => void;
  onShareActivePlan: () => Promise<void>;
  onCreateCustomPlan: (input: {
    title: string;
    description?: string;
    servings: number;
    meals: SharedMealEntry[];
  }) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
  onAddPlanToGrocery: (plan: SharedMealPlanRow) => Promise<void>;
}

export function SharedMealPlansView({
  plans,
  members,
  currentUserId,
  canAdmin,
  hasShareConsent,
  saving,
  onEnableConsent,
  onShareActivePlan,
  onCreateCustomPlan,
  onDeletePlan,
  onAddPlanToGrocery,
}: SharedMealPlansViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [servings, setServings] = useState("2");
  const [mealsText, setMealsText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const memberName = (userId: string) =>
    members.find((m) => m.user_id === userId)?.display_name ?? "Household member";

  const handleSubmitCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const lines = mealsText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (title.trim().length < 2) {
      setFormError("Enter a title of at least 2 characters.");
      return;
    }
    if (lines.length === 0) {
      setFormError("Add at least one meal (one per line).");
      return;
    }
    const meals: SharedMealEntry[] = lines.slice(0, 21).map((line, idx) => ({
      dayLabel: `Meal ${idx + 1}`,
      mealSlot: "dinner",
      name: line.slice(0, 120),
    }));
    try {
      await onCreateCustomPlan({
        title: title.trim(),
        description: description.trim() || undefined,
        servings: Math.max(1, Math.min(20, Number(servings) || 2)),
        meals,
      });
      setTitle("");
      setDescription("");
      setServings("2");
      setMealsText("");
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not share meal plan.");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">Shared meal plans</CardTitle>
            <CardDescription>
              Explicitly shared snapshots only. Private nutrition logs, calorie targets, and personal diet plans stay hidden.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {hasShareConsent ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void onShareActivePlan()}
                >
                  <Utensils className="h-4 w-4" />
                  Share my active plan
                </Button>
                <Button
                  size="sm"
                  disabled={saving}
                  onClick={() => setShowForm((v) => !v)}
                >
                  <Plus className="h-4 w-4" />
                  {showForm ? "Cancel" : "Add shared plan"}
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={onEnableConsent}>
                Allow meal sharing
              </Button>
            )}
          </div>
        </CardHeader>

        {!hasShareConsent && (
          <CardContent className="pt-0">
            <div className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
              Your personal meal plan sharing permission is currently off. You can still view plans shared by consenting household members, and toggle sharing on anytime under Privacy controls.
            </div>
          </CardContent>
        )}

        {showForm && hasShareConsent && (
          <CardContent className="border-t border-border pt-5">
            <form onSubmit={(e) => void handleSubmitCustom(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="shared-plan-title">Plan title</Label>
                  <Input
                    id="shared-plan-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Weeknight Family Dinners"
                    maxLength={120}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shared-plan-servings">Servings</Label>
                  <Input
                    id="shared-plan-servings"
                    type="number"
                    min={1}
                    max={20}
                    value={servings}
                    onChange={(e) => setServings(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shared-plan-desc">Description (optional)</Label>
                <Input
                  id="shared-plan-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Quick shared cooking notes or preferences"
                  maxLength={400}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shared-plan-meals">Meals (one per line)</Label>
                <textarea
                  id="shared-plan-meals"
                  rows={4}
                  value={mealsText}
                  onChange={(e) => setMealsText(e.target.value)}
                  placeholder={"Mon: Grilled Paneer & Dal with Roti\nWed: Rajma Chawal & Cucumber Raita\nFri: Vegetable Khichdi & Curd"}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              {formError && <p className="text-xs text-destructive">{formError}</p>}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Share with household
                </Button>
              </div>
            </form>
          </CardContent>
        )}
      </Card>

      {plans.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center">
            <p className="text-sm font-medium text-foreground">
              No meal plans shared yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Members who enable meal sharing can post family-friendly meal plans here without exposing private calorie or macro logs.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {plans.map((plan) => {
            const meals = parseSharedMealsJson(plan.meals_json);
            const canDelete =
              canAdmin || (currentUserId != null && plan.shared_by_user_id === currentUserId);
            return (
              <Card key={plan.id} className="flex flex-col">
                <CardHeader className="border-b border-border pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">{plan.title}</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Shared by {memberName(plan.shared_by_user_id)} · {plan.servings} serving
                        {plan.servings === 1 ? "" : "s"}
                      </p>
                    </div>
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${plan.title}`}
                        disabled={saving}
                        onClick={() => void onDeletePlan(plan.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  {plan.description && (
                    <CardDescription className="pt-1">{plan.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex-1 pt-4">
                  <ul className="divide-y divide-border text-sm">
                    {meals.map((meal, idx) => (
                      <li
                        key={`${plan.id}-${idx}`}
                        className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{meal.name}</p>
                          <p className="text-xs capitalize text-muted-foreground">
                            {meal.dayLabel} · {meal.mealSlot}
                          </p>
                        </div>
                        {meal.servingSize && (
                          <span className="shrink-0 font-mono text-xs text-muted-foreground">
                            {meal.servingSize}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <div className="border-t border-border px-6 py-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={saving || meals.length === 0}
                    onClick={() => void onAddPlanToGrocery(plan)}
                  >
                    <ShoppingBasket className="h-4 w-4" />
                    Send meals to grocery list
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface SharedGroceryListsViewProps {
  lists: HydratedGroceryList[];
  saving: boolean;
  onCreateList: (input: { title: string; notes?: string }) => Promise<void>;
  onDeleteList: (listId: string) => Promise<void>;
  onAddItem: (input: {
    listId: string;
    name: string;
    quantity?: string;
    category: GroceryCategory;
  }) => Promise<void>;
  onToggleItem: (itemId: string, checked: boolean) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export function SharedGroceryListsView({
  lists,
  saving,
  onCreateList,
  onDeleteList,
  onAddItem,
  onToggleItem,
  onDeleteItem,
}: SharedGroceryListsViewProps) {
  const [newListTitle, setNewListTitle] = useState("");
  const [newListNotes, setNewListNotes] = useState("");
  const [listError, setListError] = useState<string | null>(null);

  const [itemDrafts, setItemDrafts] = useState<
    Record<string, { name: string; quantity: string; category: GroceryCategory }>
  >({});

  const getDraft = (listId: string) =>
    itemDrafts[listId] ?? { name: "", quantity: "", category: "Produce" as GroceryCategory };

  const setDraft = (
    listId: string,
    patch: Partial<{ name: string; quantity: string; category: GroceryCategory }>,
  ) => {
    setItemDrafts((prev) => ({
      ...prev,
      [listId]: { ...getDraft(listId), ...patch },
    }));
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    setListError(null);
    if (newListTitle.trim().length < 2) {
      setListError("Enter a list title (at least 2 characters).");
      return;
    }
    try {
      await onCreateList({
        title: newListTitle.trim(),
        notes: newListNotes.trim() || undefined,
      });
      setNewListTitle("");
      setNewListNotes("");
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Could not create list.");
    }
  };

  const handleAddItem = async (e: React.FormEvent, listId: string) => {
    e.preventDefault();
    const draft = getDraft(listId);
    if (!draft.name.trim()) return;
    await onAddItem({
      listId,
      name: draft.name.trim(),
      quantity: draft.quantity.trim() || undefined,
      category: draft.category,
    });
    setDraft(listId, { name: "", quantity: "" });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Shared grocery lists</CardTitle>
          <CardDescription>
            Collaborate on shopping items across everyone in this household without exposing individual nutrition logs.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => void handleCreateList(e)}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="grocery-list-title">New grocery list</Label>
              <Input
                id="grocery-list-title"
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                placeholder="e.g. Weekend Market Run"
                maxLength={100}
              />
            </div>
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="grocery-list-notes">Notes (optional)</Label>
              <Input
                id="grocery-list-notes"
                value={newListNotes}
                onChange={(e) => setNewListNotes(e.target.value)}
                placeholder="Store or meal prep reminder"
                maxLength={300}
              />
            </div>
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" />
              Create list
            </Button>
          </form>
          {listError && <p className="mt-2 text-xs text-destructive">{listError}</p>}
        </CardContent>
      </Card>

      {lists.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center">
            <p className="text-sm font-medium text-foreground">
              No shared grocery lists yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Create your first household list above or send meals directly from Shared Meal Plans.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {lists.map((list) => {
            const draft = getDraft(list.id);
            const checkedCount = list.items.filter((i) => i.checked).length;
            return (
              <Card key={list.id}>
                <CardHeader className="border-b border-border pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">{list.title}</CardTitle>
                      <CardDescription className="mt-1">
                        {checkedCount} of {list.items.length} checked
                        {list.notes ? ` · ${list.notes}` : ""}
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      aria-label={`Delete ${list.title}`}
                      disabled={saving}
                      onClick={() => void onDeleteList(list.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 pt-5">
                  <form
                    onSubmit={(e) => void handleAddItem(e, list.id)}
                    className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
                  >
                    <Input
                      aria-label="Item name"
                      className="sm:col-span-5"
                      placeholder="Add item (e.g. Eggs, Oats, Paneer)"
                      value={draft.name}
                      onChange={(e) => setDraft(list.id, { name: e.target.value })}
                      maxLength={120}
                    />
                    <Input
                      aria-label="Quantity"
                      className="sm:col-span-2"
                      placeholder="Qty"
                      value={draft.quantity}
                      onChange={(e) => setDraft(list.id, { quantity: e.target.value })}
                      maxLength={40}
                    />
                    <select
                      aria-label="Category"
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:col-span-3"
                      value={draft.category}
                      onChange={(e) =>
                        setDraft(list.id, {
                          category: e.target.value as GroceryCategory,
                        })
                      }
                    >
                      {GROCERY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="submit"
                      className="sm:col-span-2"
                      disabled={saving || !draft.name.trim()}
                    >
                      Add
                    </Button>
                  </form>

                  {list.items.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No items in this list yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {list.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => void onToggleItem(item.id, !item.checked)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                          >
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                                item.checked
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-input bg-background",
                              )}
                            >
                              {item.checked && <Check className="h-3.5 w-3.5" />}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={cn(
                                  "truncate text-sm font-medium",
                                  item.checked
                                    ? "line-through text-muted-foreground"
                                    : "text-foreground",
                                )}
                              >
                                {item.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.category}
                                {item.quantity ? ` · ${item.quantity}` : ""}
                              </p>
                            </div>
                          </button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${item.name}`}
                            disabled={saving}
                            onClick={() => void onDeleteItem(item.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
