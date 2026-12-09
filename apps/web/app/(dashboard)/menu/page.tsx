"use client";

import { EyeOff, Layers, Leaf, Pencil, Trash2, UtensilsCrossed } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AddCategoryDialog } from "@/components/menu/add-category-dialog";
import { AddItemDialog } from "@/components/menu/add-item-dialog";
import { ComboComponentsDialog } from "@/components/menu/combo-components-dialog";
import { EditCategoryDialog } from "@/components/menu/edit-category-dialog";
import { EditItemDialog } from "@/components/menu/edit-item-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ResponsiveTabs } from "@/components/ui/nav-picker";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useBranch } from "@/hooks/use-branch";
import {
  useCategories,
  useDeleteCategory,
  useDeleteMenuItem,
  useMenuItems,
  useUpdateMenuItem,
  type MenuCategory,
  type MenuItem,
} from "@/hooks/use-menu";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { cn } from "@/lib/utils";

export default function MenuPage() {
  const { branchId } = useBranch();
  const { data: me } = useCurrentUser();
  // menu.view alone is read-only; every edit control needs menu.manage.
  const canManage = hasPermission(me?.user, "menu.manage");
  const { data: categories, isLoading: categoriesLoading } = useCategories(branchId);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const { data: items, isLoading: itemsLoading } = useMenuItems(branchId, selectedCategoryId);
  const { data: allItems } = useMenuItems(branchId);
  const updateItem = useUpdateMenuItem(branchId);
  const deleteItem = useDeleteMenuItem(branchId);
  const deleteCategory = useDeleteCategory(branchId);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [comboItem, setComboItem] = useState<MenuItem | null>(null);
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const selectedCategory = categories?.find((c) => c.id === selectedCategoryId);

  const isItemActive = (item: MenuItem) => item.isActive ?? true;

  const handleToggleItemActive = (item: MenuItem) => {
    if (!canManage) return;
    const nextActive = !isItemActive(item);
    setTogglingId(item.id);
    updateItem.mutate(
      { id: item.id, dto: { isActive: nextActive } },
      {
        onSuccess: () => {
          toast.success(`${item.name} ${nextActive ? "enabled" : "disabled"}`);
        },
        onError: (err) => {
          toast.error(err instanceof ApiError ? err.message : "Could not update item status");
        },
        onSettled: () => {
          setTogglingId(null);
        },
      },
    );
  };

  const renderActiveToggle = (item: MenuItem) => {
    const active = isItemActive(item);
    const busy = togglingId === item.id;
    return (
      <button
        type="button"
        role="switch"
        aria-checked={active}
        aria-label={`${active ? "Disable" : "Enable"} ${item.name}`}
        disabled={!canManage || busy}
        onClick={() => handleToggleItemActive(item)}
        className={cn(
          "inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          active ? "bg-emerald-600" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
            active ? "translate-x-5" : "translate-x-0",
          )}
        />
      </button>
    );
  };

  const onDeleteCategory = (category: MenuCategory) => {
    if (!confirm(`Delete the "${category.name}" category? This cannot be undone.`)) return;
    deleteCategory.mutate(category.id, {
      onSuccess: () => {
        toast.success(`"${category.name}" deleted`);
        if (selectedCategoryId === category.id) setSelectedCategoryId(undefined);
      },
      onError: (err) =>
        toast.error(
          err instanceof ApiError ? err.message : "Could not delete category — remove its items first",
        ),
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Menu"
        description={
          <>
            {canManage
              ? "Categories, items, and pricing"
              : "Categories, items, and pricing (view only)"}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">
              Categories
            </h2>
          </div>

          {categoriesLoading ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-9 rounded-lg" />
              ))}
            </div>
          ) : (
            <>
              {/* Phones: one swipeable row of big tap-friendly chips. */}
              <div className="flex flex-col gap-3 lg:hidden">
                <ResponsiveTabs
                  mobileOnly
                  label="Category"
                  value={selectedCategoryId ?? "all"}
                  onChange={(id) => setSelectedCategoryId(id === "all" ? undefined : id)}
                  items={[
                    { id: "all", label: "All items" },
                    ...(categories ?? []).map((c) => ({
                      id: c.id,
                      label: c.name,
                      hint: `${c._count.items} items${c.showOnWebsite ? "" : " · hidden"}`,
                    })),
                  ]}
                />
                {selectedCategory && (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-secondary/60 px-3 py-2">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium text-foreground">
                        {selectedCategory.name}
                      </span>
                      {!selectedCategory.showOnWebsite && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <EyeOff className="h-3 w-3" /> Hidden from website
                        </span>
                      )}
                    </span>
                    {canManage && (
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-10 gap-1.5 px-3"
                          onClick={() => setEditingCategory(selectedCategory)}
                        >
                          <Pencil className="h-4 w-4" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-10 gap-1.5 px-3 text-destructive"
                          onClick={() => onDeleteCategory(selectedCategory)}
                        >
                          <Trash2 className="h-4 w-4" /> Delete
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="hidden flex-col gap-1 lg:flex">
                <button
                  onClick={() => setSelectedCategoryId(undefined)}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                    !selectedCategoryId
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  All items
                </button>
                {categories?.map((cat) => (
                  <div
                    key={cat.id}
                    className={cn(
                      "group flex items-center justify-between rounded-lg py-1 pl-3 pr-1 text-left text-sm font-medium transition-colors",
                      selectedCategoryId === cat.id
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    <button
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className="min-w-0 flex-1 truncate py-1 text-left"
                    >
                      {cat.name}
                    </button>
                    {!cat.showOnWebsite && (
                      <span
                        title="Hidden from website"
                        className="mr-1 shrink-0 text-muted-foreground"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        <span className="sr-only">Hidden from website</span>
                      </span>
                    )}
                    <span
                      className={cn(
                        "shrink-0 text-xs text-muted-foreground",
                        canManage && "group-hover:hidden",
                      )}
                    >
                      {cat._count.items}
                    </span>
                    {canManage && (
                      <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground hover:text-primary"
                          title="Edit category"
                          onClick={() => setEditingCategory(cat)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground hover:text-destructive"
                          title="Delete category"
                          onClick={() => onDeleteCategory(cat)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {canManage && <AddCategoryDialog branchId={branchId} />}
        </Card>

        <Card className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-medium text-foreground">Items</h2>
            {canManage && <AddItemDialog branchId={branchId} categories={categories ?? []} />}
          </div>

          {itemsLoading ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : items && items.length > 0 ? (
            <>
              <ul className="flex flex-col divide-y divide-border md:hidden">
                {items.map((item) => {
                  const active = isItemActive(item);
                  const desc = item.description?.trim();
                  return (
                    <li
                      key={item.id}
                      className={cn("flex flex-col gap-2 py-3 first:pt-0", !active && "opacity-75")}
                    >
                      <div className="flex items-start gap-3">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- uploaded asset served from the backend, not a Next-optimizable remote source
                          <img
                            src={item.imageUrl}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <div className="h-12 w-12 shrink-0 rounded-md bg-secondary" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                              {item.isVeg && (
                                <Leaf className="h-3.5 w-3.5 shrink-0 text-success" />
                              )}
                              <span className="min-w-0 break-words">{item.name}</span>
                            </p>
                            {!active && (
                              <Badge variant="secondary" className="text-[11px]">
                                Disabled
                              </Badge>
                            )}
                          </div>
                          {desc && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                              {desc}
                            </p>
                          )}
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {item.category.name}
                            {item.station ? ` · ${item.station.name}` : ""}
                            {` · ${Number(item.taxRatePercent)}% tax`}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                          {formatCurrency(item.price)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {renderActiveToggle(item)}
                          <span className="text-xs text-muted-foreground">
                            {active ? "Enabled" : "Disabled"}
                          </span>
                        </div>
                        {canManage && (
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              className={cn("h-10 gap-1.5 px-3", item.isCombo && "text-primary")}
                              onClick={() => setComboItem(item)}
                            >
                              <Layers className="h-4 w-4" /> Combo
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-10 gap-1.5 px-3"
                              onClick={() => setEditingItem(item)}
                            >
                              <Pencil className="h-4 w-4" /> Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-10 w-10 text-destructive"
                              aria-label={`Delete ${item.name}`}
                              onClick={() =>
                                deleteItem.mutate(item.id, {
                                  onSuccess: () => toast.success(`${item.name} removed`),
                                  onError: (err) =>
                                    toast.error(
                                      err instanceof ApiError
                                        ? err.message
                                        : "Could not remove item",
                                    ),
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Station</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Tax</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => {
                      const active = isItemActive(item);
                      const desc = item.description?.trim();
                      return (
                        <TableRow key={item.id} className={cn(!active && "opacity-75")}>
                          <TableCell className="font-medium text-foreground">
                            <div className="flex items-center gap-3">
                              {item.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element -- uploaded asset served from the backend, not a Next-optimizable remote source
                                <img
                                  src={item.imageUrl}
                                  alt=""
                                  className="h-9 w-9 shrink-0 rounded-md object-cover"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground">
                                  <UtensilsCrossed className="h-4 w-4" aria-hidden />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  {item.isVeg && (
                                    <Leaf className="h-3.5 w-3.5 shrink-0 text-success" />
                                  )}
                                  <span className="truncate">{item.name}</span>
                                  {!active && (
                                    <Badge variant="secondary" className="text-[11px]">
                                      Disabled
                                    </Badge>
                                  )}
                                </div>
                                                               {desc && (
                                  <p
                                    title={desc}
                                    className="mt-0.5 max-w-[230px] truncate text-xs font-normal text-muted-foreground"
                                  >
                                    {desc}
                                  </p>
                                )}

                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {item.category.name}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {item.station ? (
                              <Badge variant="secondary" className="font-normal">
                                {item.station.name}
                              </Badge>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCurrency(item.price)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {Number(item.taxRatePercent)}%
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {renderActiveToggle(item)}
                            </div>
                          </TableCell>
                          <TableCell>
                            {canManage && (
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className={cn(
                                    "h-8 w-8 text-muted-foreground hover:text-primary",
                                    item.isCombo && "text-primary",
                                  )}
                                  title="Combo components"
                                  onClick={() => setComboItem(item)}
                                >
                                  <Layers className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-primary"
                                  title="Edit item"
                                  onClick={() => setEditingItem(item)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                  title="Delete item"
                                  onClick={() =>
                                    deleteItem.mutate(item.id, {
                                      onSuccess: () => toast.success(`${item.name} removed`),
                                      onError: (err) =>
                                        toast.error(
                                          err instanceof ApiError
                                            ? err.message
                                            : "Could not remove item",
                                        ),
                                    })
                                  }
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <p className="text-sm font-medium text-foreground">No items yet</p>
              <p className="text-sm text-muted-foreground">
                Add a category, then add your first menu item.
              </p>
            </div>
          )}
        </Card>
      </div>

      <ComboComponentsDialog
        branchId={branchId}
        item={comboItem}
        allItems={allItems ?? []}
        open={!!comboItem}
        onOpenChange={(open) => !open && setComboItem(null)}
      />

      {editingCategory && (
        <EditCategoryDialog
          branchId={branchId}
          category={editingCategory}
          onClose={() => setEditingCategory(null)}
        />
      )}

      {editingItem && (
        <EditItemDialog
          branchId={branchId}
          item={editingItem}
          categories={categories ?? []}
          onClose={() => setEditingItem(null)}
        />
      )}
    </div>
  );
}
