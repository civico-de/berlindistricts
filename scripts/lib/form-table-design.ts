/** Shared layouts for SearchKit headings, stacked Afform fields and public inputs. */
export function formTableDesign(
  headingStyle = 'box-shadow: inset 0 -2px color-mix(in srgb, var(--crm-table-header-color) 25%, var(--crm-table-header-bg-color));',
): string {
  return `
/* The contact directory groups its filters above the native SearchKit toolbar. */
#bootstrap-theme .berlin-contact-directory > .af-container {
  background: var(--crm-container-bg-color);
  border: var(--crm-border);
  border-radius: var(--crm-form-block-border-radius);
  padding: var(--crm-l-reg);
  margin-block-end: var(--crm-l-reg);
}

#bootstrap-theme .berlin-contact-directory > .af-layout-cols > af-field {
  --crm-input-width: 100%;
  flex: 1 1 14rem;
  min-inline-size: 0;
}

/* Select2 sets an inline width on the replacement control. */
#bootstrap-theme .berlin-contact-directory .crm-af-field :is(input.form-control, .select2-container) {
  inline-size: 100%;
  min-inline-size: 100%;
  max-inline-size: 100%;
}

/* The toolbar shares one wrapping row between selection, count and creation. */
#bootstrap-theme .berlin-contact-directory .crm-search-display-table > .form-inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--crm-l-medium-1);
}

/* Keep the create action at the trailing edge when the toolbar fits on one line. */
#bootstrap-theme .berlin-contact-directory .form-inline > .pull-right {
  margin-inline-start: auto;
}

/* The bulk menu uses the secondary surface while the create action uses the accent. */
#bootstrap-theme .berlin-contact-directory .crm-search-task-menu:not(:hover, :focus-visible, [aria-expanded="true"]) {
  background: var(--crm-container-bg-color);
  color: var(--crm-text-color);
  border-color: var(--crm-border-color);
  box-shadow: none;
}

/* Contact links need contrast on both alternating row backgrounds. */
#bootstrap-theme .berlin-contact-directory td.crm-search-col-type-field a {
  color: color-mix(in srgb, var(--crm-link-color) 75%, var(--crm-text-color));
  text-decoration: underline;
}

/* On narrow screens the create action occupies its own row. */
@media (width <= 36rem) {
  #bootstrap-theme .berlin-contact-directory .form-inline > .pull-right,
  #bootstrap-theme .berlin-contact-directory .pull-right > .btn-group,
  #bootstrap-theme .berlin-contact-directory .pull-right > .btn-group > .btn {
    inline-size: 100%;
  }
}

/* SearchKit headers need a separate baseline and spacing above editable results. */
#bootstrap-theme .crm-search-display-table > table.table > thead > tr > th {
  padding: var(--crm-l-medium-2) var(--crm-l-medium-1);
  line-height: 1.35;
  vertical-align: middle;
  ${headingStyle}
}

/* Riverlea exposes the sort color; inline placement keeps the arrow inside its column. */
#bootstrap-theme .crm-search-display-table > table.table > thead > tr > th i.crm-search-table-column-sort-icon {
  position: static;
  margin: 0;
  margin-inline-end: .25em;
}

/* Keep SearchKit's split selection button together and aligned with the row checkboxes. */
#bootstrap-theme .crm-search-display-table > table.table > thead > tr > th.crm-search-result-select {
  inline-size: 1%;
  padding-inline-start: 0;
}
#bootstrap-theme .crm-search-display-table th.crm-search-result-select > .btn-group {
  display: inline-flex;
  vertical-align: middle;
}
#bootstrap-theme .crm-search-display-table th.crm-search-result-select > .btn-group > button.btn {
  display: inline-grid;
  place-items: center;
  flex: none;
  min-inline-size: 2rem;
  block-size: 2rem;
  min-block-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: color-mix(in srgb, var(--crm-table-header-color) 12%, transparent);
  color: var(--crm-table-header-color);
  box-shadow: none;
}
#bootstrap-theme .crm-search-display-table th.crm-search-result-select > .btn-group > button.dropdown-toggle {
  min-inline-size: 1.5rem;
  border-inline-start: 1px solid color-mix(in srgb, currentcolor 45%, transparent);
}
#bootstrap-theme .crm-search-display-table th.crm-search-result-select > .btn-group > button.btn:is(:hover, [aria-expanded="true"]) {
  background: color-mix(in srgb, var(--crm-table-header-color) 25%, transparent);
}
#bootstrap-theme .crm-search-display-table th.crm-search-result-select > .btn-group > button.btn:focus-visible {
  outline: 2px solid currentcolor;
  outline-offset: -2px;
}
#bootstrap-theme .crm-search-display-table th.crm-search-result-select button.btn i.crm-i {
  color: inherit;
}

/* Space ordinary data cells independently of row actions and inline editors. */
#bootstrap-theme .crm-search-display-table > table.table > tbody > tr > td.crm-search-col-type-field:not(.crm-search-field-editing) {
  padding: var(--crm-l-medium-2) var(--crm-l-medium-1);
  line-height: 1.5;
}
#bootstrap-theme .crm-search-display-table td.crm-search-col-type-field.text-right {
  font-variant-numeric: tabular-nums;
}

/* Limit multiword heading widths while keeping short labels together. */
#bootstrap-theme .crm-search-display-table > table > thead .crm-search-display-table-column-label {
  display: inline-block;
  inline-size: max-content;
  max-inline-size: 15ch;
  text-wrap: balance;
}

/* Stacked entity fields need a rhythm between label/control pairs and more room for email. */
#bootstrap-theme fieldset[af-fieldset] > af-field {
  display: block;
  margin-block-end: var(--crm-l-reg);
}
#bootstrap-theme fieldset[af-fieldset] > af-field > .crm-af-field-label {
  margin-block-end: var(--crm-l-small);
}
#bootstrap-theme fieldset[af-fieldset] .crm-af-field > input.form-control:is([type="text"], [type="email"]) {
  box-sizing: border-box;
  inline-size: min(100%, 36ch);
  min-block-size: 2.5rem;
}
#bootstrap-theme fieldset[af-fieldset] .crm-af-field > input.form-control[type="email"] {
  inline-size: min(100%, 44ch);
}

/* Keep the contact fields in reading order as the form changes from two columns to one. */
#bootstrap-theme .berlin-contact-form {
  box-sizing: border-box;
  min-inline-size: 0;
  max-inline-size: 48rem;
}
#bootstrap-theme .berlin-contact-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: var(--crm-l-reg);
}
#bootstrap-theme .berlin-contact-fields > af-field {
  --crm-input-width: 100%;
  min-inline-size: 0;
}
#bootstrap-theme .berlin-contact-form .berlin-contact-fields .crm-af-field :is(input.form-control:not([type="checkbox"], [type="radio"]), select.form-control, .crm-form-date-wrapper, .select2-container) {
  box-sizing: border-box;
  min-inline-size: 100%;
  max-inline-size: 100%;
}

/* Public profile controls use --crm-input-width even for email and combine fixed heights with block padding. */
.crm-container.crm-public .crm-section .content > input.crm-form-text:is(.big, .email, [type="email"]) {
  --crm-input-width: min(100%, 36ch);
  box-sizing: border-box;
  inline-size: min(100%, 36ch);
  min-block-size: 2.5rem;
  padding-block: .375rem;
}
.crm-container.crm-public .crm-section .content > input.crm-form-text:is(.email, [type="email"], [name^="email-"], [autocomplete="email"]) {
  --crm-input-width: min(100%, 44ch);
  inline-size: min(100%, 44ch);
}

/* Keep the contact's eight-column activity table within its panel, including beside the open sidebar. */
#mainTabContainer .crm-activity-selector-activity .dataTables_wrapper {
  overflow-x: auto;
}
#mainTabContainer .crm-activity-selector-activity table.dataTable {
  display: table;
}
#mainTabContainer .crm-activity-selector-activity :is(.crm-datatable-pager-top, .crm-datatable-pager-bottom) {
  position: sticky;
  inset-inline-start: 0;
  flex-wrap: wrap;
  gap: var(--crm-l-small);
}
#mainTabContainer .activity-search-options > .crm-inline-edit-field,
#mainTabContainer .activity-search-options .select2-container {
  box-sizing: border-box;
  max-inline-size: 100%;
}

/* Keep wide results locally scrollable when the desktop sidebar styles are inactive. */
@media (width < 768px) {
  #bootstrap-theme .crm-search-display-table:has(> table.table) {
    overflow-x: auto;
  }
}

/* Keep report descriptions and their actions together as columns wrap on phones. */
@media screen and (width < 768px) {
  .crm-report-instanceList-form-block .report-layout > tbody {
    display: block;
  }
  .crm-report-instanceList {
    display: flex;
    flex-wrap: wrap;
  }
  .crm-report-instanceList > td {
    flex: 1 1 12rem;
    min-inline-size: 0;
    box-sizing: border-box;
    overflow-wrap: anywhere;
  }
}

/* On small screens the public form grid puts each label above its control. */
@media (width <= 40rem) {
  .crm-container.crm-public .crm-section:has(> .label):has(> .content) {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--crm-l-small);
  }
}
`;
}
