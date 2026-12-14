"use client"

import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type Row,
  type SortingState,
  type Table as TanTable,
  type VisibilityState,
  type RowSelectionState,
} from "@tanstack/react-table"
import { motion, AnimatePresence } from "motion/react"
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Search,
  X,
  PlusCircle,
  Check,
  SearchX,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Kbd } from "@/components/ui/kbd"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { EmptyState, TableSkeleton } from "@/components/patterns/feedback"

// ---------------------------------------------------------------- helpers
export function SortableHeader<TData>({ column, title, className }: { column: Column<TData, unknown>; title: string; className?: string }) {
  if (!column.getCanSort()) return <span className={className}>{title}</span>
  const sorted = column.getIsSorted()
  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "-ml-1.5 inline-flex h-7 items-center gap-1 rounded-sm px-1.5 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
        sorted && "text-foreground",
        className
      )}
      aria-label={`Sort by ${title}`}
    >
      {title}
      {sorted === "asc" ? <ArrowUp className="size-3" /> : sorted === "desc" ? <ArrowDown className="size-3" /> : <ChevronsUpDown className="size-3 opacity-50" />}
    </button>
  )
}

/** Checkbox column for row selection. Spread first in your columns array. */
export function selectColumn<TData>(): ColumnDef<TData> {
  return {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
        onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
        aria-label="Select all rows on this page"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(v) => row.toggleSelected(!!v)}
        onClick={(e) => e.stopPropagation()}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
    size: 32,
  }
}

/** Filter fn for faceted (multi-select) columns. */
export const facetFilter = <TData,>(row: Row<TData>, id: string, value: string[]) =>
  !value?.length || value.includes(String(row.getValue(id)))

export type FacetOption = { label: string; value: string; icon?: React.ComponentType<{ className?: string }> }
export type FacetConfig = { columnId: string; title: string; options: FacetOption[] }

// ---------------------------------------------------------------- Faceted filter
function FacetedFilter<TData>({ column, title, options }: { column?: Column<TData, unknown>; title: string; options: FacetOption[] }) {
  const facets = column?.getFacetedUniqueValues()
  const selected = new Set((column?.getFilterValue() as string[]) ?? [])

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="border-dashed">
          <PlusCircle />
          {title}
          {selected.size > 0 && (
            <>
              <span className="mx-0.5 h-3.5 w-px bg-border" />
              {selected.size > 2 ? (
                <Badge variant="default">{selected.size} selected</Badge>
              ) : (
                options
                  .filter((o) => selected.has(o.value))
                  .map((o) => (
                    <Badge key={o.value} variant="default">
                      {o.label}
                    </Badge>
                  ))
              )}
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>No results.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const isSelected = selected.has(o.value)
                const Icon = o.icon
                return (
                  <CommandItem
                    key={o.value}
                    onSelect={() => {
                      const next = new Set(selected)
                      if (isSelected) next.delete(o.value)
                      else next.add(o.value)
                      column?.setFilterValue(next.size ? Array.from(next) : undefined)
                    }}
                  >
                    <span
                      className={cn(
                        "grid size-4 place-items-center rounded-xs border border-border-strong",
                        isSelected && "border-primary bg-primary text-primary-foreground"
                      )}
                    >
                      {isSelected && <Check className="size-3" />}
                    </span>
                    {Icon && <Icon className="size-3.5 text-muted-foreground" />}
                    <span className="flex-1">{o.label}</span>
                    <span className="font-mono text-caption text-muted-foreground">{facets?.get(o.value) ?? 0}</span>
                  </CommandItem>
                )
              })}
            </CommandGroup>
            {selected.size > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem onSelect={() => column?.setFilterValue(undefined)} className="justify-center">
                    Clear filter
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

// ---------------------------------------------------------------- Toolbar
function Toolbar<TData>({
  table,
  facets,
  searchPlaceholder,
  toolbarActions,
}: {
  table: TanTable<TData>
  facets?: FacetConfig[]
  searchPlaceholder: string
  toolbarActions?: React.ReactNode
}) {
  const searchRef = React.useRef<HTMLInputElement>(null)
  const isFiltered = table.getState().columnFilters.length > 0 || !!table.getState().globalFilter

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={searchRef}
          value={(table.getState().globalFilter as string) ?? ""}
          onChange={(e) => table.setGlobalFilter(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && table.setGlobalFilter("")}
          placeholder={searchPlaceholder}
          className="h-7 pl-8 text-body-sm"
          aria-label={searchPlaceholder}
        />
      </div>
      {facets?.map((f) => (
        <FacetedFilter key={f.columnId} column={table.getColumn(f.columnId)} title={f.title} options={f.options} />
      ))}
      {isFiltered && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            table.resetColumnFilters()
            table.setGlobalFilter("")
          }}
        >
          Reset <X />
        </Button>
      )}
      <div className="ml-auto flex items-center gap-2">
        {toolbarActions}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" aria-label="Toggle columns">
              <Columns3 /> <span className="hidden sm:inline">View</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {table
              .getAllColumns()
              .filter((c) => c.getCanHide())
              .map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.id}
                  checked={c.getIsVisible()}
                  onCheckedChange={(v) => c.toggleVisibility(!!v)}
                  onSelect={(e) => e.preventDefault()}
                >
                  {(c.columnDef.meta as { label?: string } | undefined)?.label ?? c.id}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Pagination
function Pagination<TData>({ table }: { table: TanTable<TData> }) {
  const { pageIndex, pageSize } = table.getState().pagination
  const total = table.getFilteredRowModel().rows.length
  const from = total === 0 ? 0 : pageIndex * pageSize + 1
  const to = Math.min(total, (pageIndex + 1) * pageSize)
  const selected = table.getFilteredSelectedRowModel().rows.length

  return (
    <div className="flex flex-col-reverse items-center justify-between gap-3 px-1 text-caption text-muted-foreground sm:flex-row">
      <div>
        {selected > 0 ? (
          <span>
            <span className="text-foreground tabular-nums">{selected}</span> of {total} selected
          </span>
        ) : (
          <span className="tabular-nums">
            {from}–{to} of {total}
          </span>
        )}
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline">Rows</span>
          <Select value={String(pageSize)} onValueChange={(v) => table.setPageSize(Number(v))}>
            <SelectTrigger size="sm" className="h-7 w-16" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from(new Set([pageSize, 10, 20, 30, 50])).sort((a, b) => a - b).map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <span className="tabular-nums">
          Page {table.getPageCount() === 0 ? 0 : pageIndex + 1} of {table.getPageCount()}
        </span>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} aria-label="First page">
            <ChevronsLeft />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page">
            <ChevronRight />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} aria-label="Last page">
            <ChevronsRight />
          </Button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- DataTable
export type BulkAction<TData> = {
  label: string
  icon?: React.ComponentType<{ className?: string }>
  destructive?: boolean
  onClick: (rows: TData[], clear: () => void) => void
}

function DataTableInner<TData>({
  columns,
  data,
  facets,
  searchPlaceholder = "Search…",
  bulkActions,
  onRowClick,
  toolbarActions,
  loading = false,
  initialSorting = [],
  initialVisibility = {},
  pageSize = 10,
  getRowId,
  emptyState,
  className,
  dense = false,
}: {
  columns: ColumnDef<TData, unknown>[]
  data: TData[]
  facets?: FacetConfig[]
  searchPlaceholder?: string
  bulkActions?: BulkAction<TData>[]
  onRowClick?: (row: TData) => void
  toolbarActions?: React.ReactNode
  loading?: boolean
  initialSorting?: SortingState
  initialVisibility?: VisibilityState
  pageSize?: number
  getRowId?: (row: TData) => string
  emptyState?: React.ReactNode
  className?: string
  dense?: boolean
}) {
  const [sorting, setSorting] = React.useState<SortingState>(initialSorting)
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>(initialVisibility)
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [globalFilter, setGlobalFilter] = React.useState("")
  const [focusIndex, setFocusIndex] = React.useState(-1)
  const bodyRef = React.useRef<HTMLTableSectionElement>(null)

  // TanStack Table returns non-memoizable functions by design.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection, globalFilter },
    initialState: { pagination: { pageSize } },
    getRowId,
    enableRowSelection: true,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: "includesString",
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    autoResetPageIndex: true,
  })

  const rows = table.getRowModel().rows
  const selectedRows = table.getFilteredSelectedRowModel().rows.map((r) => r.original)
  const clearSelection = () => table.resetRowSelection()

  // Keyboard: J/K or arrows move focus, Enter opens, X toggles selection.
  function onKeyDown(e: React.KeyboardEvent) {
    if ((e.target as HTMLElement).closest("input,button,[role=checkbox]") && e.key !== "ArrowDown" && e.key !== "ArrowUp") return
    if (e.key === "ArrowDown" || e.key === "j") {
      e.preventDefault()
      setFocusIndex((i) => Math.min(rows.length - 1, i + 1))
    } else if (e.key === "ArrowUp" || e.key === "k") {
      e.preventDefault()
      setFocusIndex((i) => Math.max(0, i - 1))
    } else if (e.key === "Enter" && focusIndex >= 0 && onRowClick) {
      onRowClick(rows[focusIndex].original)
    } else if (e.key === "x" && focusIndex >= 0) {
      rows[focusIndex].toggleSelected()
    }
  }
  React.useEffect(() => {
    if (focusIndex < 0) return
    const el = bodyRef.current?.querySelectorAll<HTMLTableRowElement>("tr[data-row]")[focusIndex]
    el?.focus()
  }, [focusIndex])

  return (
    <div className={cn("relative flex flex-col gap-3", className)}>
      <Toolbar table={table} facets={facets} searchPlaceholder={searchPlaceholder} toolbarActions={toolbarActions} />

      {loading ? (
        <TableSkeleton rows={Math.min(pageSize, 8)} cols={5} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full caption-bottom text-body-sm" onKeyDown={onKeyDown}>
              <thead className="sticky top-0 z-10 bg-card">
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id} className="border-b border-border">
                    {hg.headers.map((h) => (
                      <th
                        key={h.id}
                        style={{ width: h.column.columnDef.size !== 150 ? h.column.columnDef.size : undefined }}
                        className="h-9 px-3 text-left align-middle text-caption font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4"
                      >
                        {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody ref={bodyRef}>
                {rows.length ? (
                  rows.map((row, i) => (
                    <tr
                      key={row.id}
                      data-row
                      tabIndex={focusIndex === i ? 0 : -1}
                      data-state={row.getIsSelected() ? "selected" : undefined}
                      onClick={() => onRowClick?.(row.original)}
                      onFocus={() => setFocusIndex(i)}
                      className={cn(
                        "group/row border-b border-border outline-none transition-colors last:border-0",
                        "hover:bg-accent/50 focus-visible:bg-accent/60 focus-visible:shadow-[inset_2px_0_0_var(--primary)] data-[state=selected]:bg-primary/[0.06]",
                        onRowClick && "cursor-pointer"
                      )}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className={cn("px-3 align-middle first:pl-4 last:pr-4", dense ? "py-1.5" : "py-2.5")}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={columns.length} className="p-4">
                      {emptyState ?? (
                        <EmptyState
                          compact
                          icon={SearchX}
                          title="No matching results"
                          description="Try a different search or clear the filters."
                          primaryAction={
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                table.resetColumnFilters()
                                table.setGlobalFilter("")
                              }}
                            >
                              Clear filters
                            </Button>
                          }
                          className="border-0"
                        />
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && <Pagination table={table} />}

      {/* Floating bulk action bar */}
      <AnimatePresence>
        {bulkActions && selectedRows.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 36 }}
            className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-border bg-popover p-1.5 pl-3 shadow-overlay"
            role="toolbar"
            aria-label="Bulk actions"
          >
            <span className="mr-2 text-body-sm text-foreground tabular-nums">
              {selectedRows.length} selected
            </span>
            {bulkActions.map((a) => {
              const Icon = a.icon
              return (
                <Button
                  key={a.label}
                  size="sm"
                  variant={a.destructive ? "destructive-soft" : "ghost"}
                  onClick={() => a.onClick(selectedRows, clearSelection)}
                >
                  {Icon && <Icon />}
                  {a.label}
                </Button>
              )
            })}
            <span className="mx-1 h-5 w-px bg-border" />
            <Button size="icon-sm" variant="ghost" onClick={clearSelection} aria-label="Clear selection">
              <X />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="sr-only">Use arrow keys or J and K to move between rows, Enter to open, X to select.</p>
    </div>
  )
}

export function TableHint() {
  return (
    <span className="hidden items-center gap-1 text-caption text-subtle-foreground md:inline-flex">
      <Kbd>J</Kbd>
      <Kbd>K</Kbd> navigate <Kbd>X</Kbd> select <Kbd>↵</Kbd> open
    </span>
  )
}

/**
 * Public DataTable. The Suspense boundary is required with Cache Components:
 * TanStack Table reads Date.now() for its internal memo timing, which Next.js
 * refuses during prerender unless the subtree can stream.
 */
export function DataTable<TData>(props: React.ComponentProps<typeof DataTableInner<TData>>) {
  return (
    <React.Suspense fallback={<TableSkeleton rows={Math.min(props.pageSize ?? 10, 8)} cols={5} />}>
      <DataTableInner {...props} />
    </React.Suspense>
  )
}