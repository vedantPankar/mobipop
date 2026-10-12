/* eslint-disable react/prop-types */
export function SettingsTable({ items }) {
  return (
    <s-table>
      <s-table-header-row>
        <s-table-header>Setting</s-table-header>
        <s-table-header>Default value</s-table-header>
      </s-table-header-row>
      <s-table-body>
        {items.map((item) => (
          <s-table-row key={item.label}>
            <s-table-cell>{item.label}</s-table-cell>
            <s-table-cell>{item.value}</s-table-cell>
          </s-table-row>
        ))}
      </s-table-body>
    </s-table>
  );
}
