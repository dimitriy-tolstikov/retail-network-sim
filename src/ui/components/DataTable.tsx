import { Table, type TableProps } from 'antd'

export type DataTableProps<T extends object> = TableProps<T> & {
  minScrollWidth?: number
  tableAriaLabel: string
}

/** Ant Design table with horizontal scroll and fixed layout for narrow viewports. */
export function DataTable<T extends object>({
  minScrollWidth = 480,
  tableAriaLabel,
  scroll,
  components,
  tableLayout = 'fixed',
  ...rest
}: DataTableProps<T>) {
  return (
    <div className="sim-table-scroll">
      <Table<T>
        {...rest}
        tableLayout={tableLayout}
        scroll={{ x: minScrollWidth, ...scroll }}
        components={{
          ...components,
          table: (props) => (
            <table {...props} aria-label={tableAriaLabel} className="sim-data-table" />
          ),
        }}
      />
    </div>
  )
}
