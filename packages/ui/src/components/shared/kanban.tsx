"use client";

import { useTranslations } from "next-intl";
import { GripVertical, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { CSS } from "@dnd-kit/utilities";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import type { StatusVariant } from "../../types";
import { cn } from "../../lib";

/** Maps StatusVariant keys to concrete dot colors for the column header indicator. */
const VARIANT_COLORS: Record<StatusVariant, string> = {
  amber: "#d97706",
  danger: "#dc2626",
  draft: "#7c3aed",
  info: "#2563eb",
  neutral: "#6b7280",
  success: "#16a34a",
  warning: "#ca8a04",
};

const VARIANT_KEYS = new Set<string>(Object.keys(VARIANT_COLORS));

/** Resolves a color value: if it's a StatusVariant key, returns the mapped hex color; otherwise returns the value as-is. */
function resolveColor(color: string): string {
  return VARIANT_KEYS.has(color) ? VARIANT_COLORS[color as StatusVariant] : color;
}

/** Minimum shape required for items used in the Kanban board. */
export interface KanbanItemBase {
  id: string;
  status: string;
}

/** Configuration for a single Kanban column. */
export interface KanbanColumnConfig {
  id: string;
  title: string;
  color?: StatusVariant | (string & {});
}

/** Payload emitted when a card is dropped into a new position. */
export interface KanbanDragEndEvent<T extends KanbanItemBase> {
  item: T;
  fromStatus: string;
  toStatus: string;
  fromIndex: number;
  toIndex: number;
}

interface KanbanProps<T extends KanbanItemBase> {
  items: T[];
  columns: KanbanColumnConfig[];
  renderCard: (item: T) => ReactNode;
  onDragEnd?: (event: KanbanDragEndEvent<T>) => void;
  onColumnsReorder?: (columns: KanbanColumnConfig[]) => void;
  onColumnEdit?: (columnId: string) => void;
  onColumnDelete?: (columnId: string) => void;
  columnEmptyState?: ReactNode;
  className?: string;
}

interface KanbanColumnProps<T extends KanbanItemBase> {
  config: KanbanColumnConfig;
  items: T[];
  renderCard: (item: T) => ReactNode;
  onEdit?: () => void;
  onDelete?: () => void;
  columnEmptyState?: ReactNode;
  sortableId: string;
}

interface KanbanCardProps {
  id: string;
  children: ReactNode;
}

function KanbanCard({ id, children }: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      data-slot="kanban-card"
      data-dragging={isDragging || undefined}
      style={style}
      className={cn(
        "bg-surface cursor-grab rounded-xs border p-3 shadow-sm transition-shadow",
        "hover:shadow-md active:cursor-grabbing",
        "",
        isDragging && "ring-ring/40 z-50 opacity-50 shadow-md ring-2",
      )}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  );
}

function KanbanColumn<T extends KanbanItemBase>({
  config,
  items,
  renderCard,
  onEdit,
  onDelete,
  columnEmptyState,
  sortableId,
}: KanbanColumnProps<T>) {
  const t = useTranslations("common");
  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: sortableId,
    data: { type: "column", columnId: config.id },
  });

  const { setNodeRef: setDroppableRef, isOver } = useDroppable({ id: config.id });
  const hasActions = !!onEdit || !!onDelete;

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setSortableRef}
      style={style}
      data-slot="kanban-column"
      data-status={config.id}
      className={cn("flex w-64 shrink-0 flex-col gap-y-2 sm:w-72", isDragging && "z-50 opacity-50")}
    >
      <div
        data-slot="kanban-column-header"
        className={cn(
          "flex h-10 cursor-grab items-center justify-between rounded-xs px-3 active:cursor-grabbing",
          "bg-muted",
        )}
        {...attributes}
        {...listeners}
      >
        <div className="flex items-center gap-x-2">
          <GripVertical className="text-foreground-subtle size-3.5" />
          {config.color && (
            <span
              data-slot="kanban-status-indicator"
              className="size-2.5 rounded-full"
              style={{ backgroundColor: resolveColor(config.color) }}
            />
          )}
          <span className="text-sm font-semibold">{config.title}</span>
        </div>
        <div className="flex items-center gap-x-1">
          <span
            className={cn(
              "grid size-5 place-items-center rounded-full text-xs font-medium",
              "bg-border-strong",
            )}
          >
            {items.length}
          </span>
          {hasActions && (
            <Popover>
              <PopoverTrigger asChild>
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  className="text-foreground-subtle hover:bg-border-strong hover:text-foreground-muted grid size-6 place-items-center rounded-xs"
                >
                  <MoreVertical className="size-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-36 p-1">
                <div className="flex flex-col">
                  {onEdit && (
                    <button
                      onClick={onEdit}
                      className="hover:bg-muted flex items-center gap-x-2 rounded-xs px-2.5 py-1.5 text-sm"
                    >
                      <Pencil className="text-foreground-subtle size-3.5" />
                      {t("edit")}
                    </button>
                  )}
                  {onDelete && (
                    <button
                      onClick={onDelete}
                      className="text-danger flex items-center gap-x-2 rounded-xs px-2.5 py-1.5 text-sm hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="size-3.5" />
                      {t("delete")}
                    </button>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>
      <div
        ref={setDroppableRef}
        data-slot="kanban-column-body"
        className={cn(
          "flex min-h-32 flex-col gap-y-2 rounded-xs p-1 transition-colors",
          isOver && "bg-primary-soft/50",
        )}
      >
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          {items.length > 0
            ? items.map((item) => (
                <KanbanCard key={item.id} id={item.id}>
                  {renderCard(item)}
                </KanbanCard>
              ))
            : (columnEmptyState ?? (
                <div
                  data-slot="kanban-empty-state"
                  className={cn(
                    "grid min-h-24 place-items-center rounded-xs border border-dashed",
                    "border-border-strong",
                  )}
                >
                  <p className="text-foreground-subtle text-sm">{t("noItems")}</p>
                </div>
              ))}
        </SortableContext>
      </div>
    </div>
  );
}

/**
 * Drag-and-drop Kanban board built on @dnd-kit.
 * Supports card dragging between columns, column reordering, and column actions.
 *
 * @template T - Item type extending KanbanItemBase
 *
 * @example
 * ```tsx
 * <Kanban
 *   items={tasks}
 *   columns={[{ id: "todo", title: "To Do" }, { id: "done", title: "Done" }]}
 *   renderCard={(task) => <p>{task.title}</p>}
 *   onDragEnd={({ item, toStatus }) => updateTask(item.id, toStatus)}
 * />
 * ```
 */
export function Kanban<T extends KanbanItemBase>({
  items,
  columns,
  renderCard,
  onDragEnd: onDragEndProp,
  onColumnsReorder,
  onColumnEdit,
  onColumnDelete,
  columnEmptyState,
  className,
}: KanbanProps<T>) {
  const [activeItem, setActiveItem] = useState<T | null>(null);
  const [activeColumn, setActiveColumn] = useState<KanbanColumnConfig | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const columnSortableIds = useMemo(() => columns.map((c) => `column-${c.id}`), [columns]);

  const itemsByStatus = useMemo(() => {
    const grouped: Record<string, T[]> = {};
    for (const col of columns) {
      grouped[col.id] = [];
    }
    for (const item of items) {
      grouped[item.status]?.push(item);
    }
    return grouped;
  }, [items, columns]);

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const { active } = event;
      if (active.data.current?.type === "column") {
        const col = columns.find((c) => c.id === active.data.current?.columnId);
        setActiveColumn(col ?? null);
      } else {
        const item = items.find((i) => i.id === active.id);
        setActiveItem(item ?? null);
      }
    },
    [items, columns],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveItem(null);
      setActiveColumn(null);

      const { active, over } = event;
      if (!over) return;

      // Column reorder
      if (active.data.current?.type === "column") {
        if (!onColumnsReorder) return;
        const activeColId = active.data.current.columnId as string;

        let targetColId: string | undefined;
        if (over.data.current?.type === "column") {
          targetColId = over.data.current.columnId as string;
        } else if (columns.some((c) => c.id === over.id)) {
          targetColId = over.id as string;
        } else {
          const overItem = items.find((i) => i.id === over.id);
          targetColId = overItem?.status;
        }

        if (!targetColId || activeColId === targetColId) return;
        const oldIndex = columns.findIndex((c) => c.id === activeColId);
        const newIndex = columns.findIndex((c) => c.id === targetColId);
        if (oldIndex !== -1 && newIndex !== -1) {
          onColumnsReorder(arrayMove(columns, oldIndex, newIndex));
        }
        return;
      }

      // Card drag
      if (!onDragEndProp) return;

      const activeId = active.id as string;
      const overId = over.id as string;

      const draggedItem = items.find((item) => item.id === activeId);
      if (!draggedItem) return;

      const fromStatus = draggedItem.status;

      let toStatus: string;
      let toIndex: number;

      const isOverColumn = columns.some((col) => col.id === overId);
      if (isOverColumn) {
        toStatus = overId;
        toIndex = itemsByStatus[overId]?.length ?? 0;
      } else {
        const overItem = items.find((item) => item.id === overId);
        if (!overItem) return;
        toStatus = overItem.status;
        toIndex = (itemsByStatus[toStatus] ?? []).findIndex((i) => i.id === overId);
      }

      const fromIndex = (itemsByStatus[fromStatus] ?? []).findIndex((i) => i.id === activeId);

      if (fromStatus === toStatus && fromIndex === toIndex) return;

      onDragEndProp({ item: draggedItem, fromStatus, toStatus, fromIndex, toIndex });
    },
    [items, columns, itemsByStatus, onDragEndProp, onColumnsReorder],
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div data-slot="kanban" className={cn("w-full overflow-hidden", className)}>
        <div className="flex w-auto snap-x snap-mandatory items-start gap-x-2 overflow-x-auto p-1">
          <SortableContext items={columnSortableIds} strategy={horizontalListSortingStrategy}>
            {columns.map((column) => (
              <KanbanColumn
                key={column.id}
                config={column}
                sortableId={`column-${column.id}`}
                items={itemsByStatus[column.id] ?? []}
                renderCard={renderCard}
                onEdit={onColumnEdit ? () => onColumnEdit(column.id) : undefined}
                onDelete={onColumnDelete ? () => onColumnDelete(column.id) : undefined}
                columnEmptyState={columnEmptyState}
              />
            ))}
          </SortableContext>
        </div>
      </div>
      <DragOverlay>
        {activeColumn ? (
          <div data-slot="kanban-column-overlay" className="flex w-64 flex-col gap-y-2 sm:w-72">
            <div
              className={cn("flex h-10 items-center gap-x-2 rounded-xs px-3 shadow-md", "bg-muted")}
            >
              <GripVertical className="text-foreground-subtle size-3.5" />
              {activeColumn.color && (
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: resolveColor(activeColumn.color) }}
                />
              )}
              <span className="text-sm font-semibold">{activeColumn.title}</span>
              <span
                className={cn(
                  "ml-auto grid size-5 place-items-center rounded-full text-xs font-medium",
                  "bg-border-strong",
                )}
              >
                {itemsByStatus[activeColumn.id]?.length ?? 0}
              </span>
            </div>
            <div
              className={cn(
                "min-h-24 rounded-xs border border-dashed",
                "border-border-strong bg-background-subtle",
              )}
            />
          </div>
        ) : activeItem ? (
          <div
            data-slot="kanban-card-overlay"
            className="bg-surface rounded-xs border p-3 shadow-md"
          >
            {renderCard(activeItem)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
