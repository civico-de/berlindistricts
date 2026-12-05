/** Navigation controls share the active stream's type, surfaces and corner radius. */
export const navigationDesign = `
/* Core's SmartMenus uses fixed link metrics and an icon-only Home entry. */
html.berlinnav-vertical #civicrm-menu,
#crm-menubar-state:checked ~ #civicrm-menu {
  font-family: var(--crm-font);
}
html.berlinnav-vertical:not(.berlinnav-collapsed) #civicrm-menu > li:not(#crm-qsearch) > a {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  box-sizing: border-box;
  min-height: 2.25rem;
  height: auto;
  padding: 0.4rem 0.85rem;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
}
html.berlinnav-vertical:not(.berlinnav-collapsed) #civicrm-menu > li > a::after {
  display: none;
}
html.berlinnav-vertical:not(.berlinnav-collapsed) #civicrm-menu > li > a > i {
  flex: 0 0 1.25rem;
  text-align: center;
  margin: 0;
}
html.berlinnav-vertical:not(.berlinnav-collapsed) #civicrm-menu > [data-name="Home"] > a > .sr-only {
  position: static;
  width: auto;
  height: auto;
  margin: 0;
  overflow: visible;
  clip-path: none;
}
html.berlinnav-vertical:not(.berlinnav-collapsed) #civicrm-menu > li > a > .sub-arrow {
  margin-inline-start: auto;
  width: 0.38rem;
  height: 0.38rem;
  border-block-start: 1.5px solid currentcolor;
  border-inline-end: 1.5px solid currentcolor;
  transform: rotate(45deg);
}
html.berlinnav-vertical #crm-qsearch > a > .sub-arrow {
  display: none;
}
/* Utilities sit below the main destinations and retain their status icon colors. */
html.berlinnav-vertical:not(.berlinnav-collapsed) #civicrm-menu > li:is(#berlinnav-toggle, #berlinnav-colormode, #berlinnav-status) > a {
  min-height: 2rem;
  font-size: 0.8125rem;
  font-weight: 500;
}
/* Status icons sit on the dark navigation surface in both color modes. */
html.berlinnav-vertical #berlinnav-status.crm-ok i {
  color: color-mix(in srgb, var(--crm-success-color), var(--crm-menubar-ink));
}
html.berlinnav-vertical #berlinnav-status:is(.crm-warning, .crm-alert) i {
  color: color-mix(in srgb, var(--crm-warning-color), var(--crm-menubar-ink));
}
html.berlinnav-vertical #berlinnav-status.crm-error i {
  color: color-mix(in srgb, var(--crm-danger-color), var(--crm-menubar-ink));
}
html.berlinnav-collapsed #civicrm-menu > li > a {
  padding-inline: 0;
  margin-inline: 0;
}
/* Quicksearch needs room for its field label inside the sidebar. */
html.berlinnav-vertical #civicrm-menu #crm-qsearch > a {
  box-sizing: border-box;
  height: auto;
  padding: 0.5rem 0.4rem;
}
#civicrm-menu input#crm-qsearch-input {
  margin-block: 0;
  padding-inline: 0.65rem;
  height: 2.15rem;
}
/* Core assigns fixed backgrounds to both menu inputs, including the focused menu finder. */
#civicrm-menu input:is(#crm-qsearch-input, #crm-menubar-drilldown) {
  transition: none;
  border: 1px solid var(--crm-input-border-color);
  border-radius: var(--crm-input-border-radius);
  background: var(--crm-input-bg-color);
  color: var(--crm-input-color);
  font-family: var(--crm-font);
  font-size: 0.875rem;
}
#civicrm-menu input:is(#crm-qsearch-input, #crm-menubar-drilldown)::placeholder {
  color: var(--crm-input-placeholder-color);
  opacity: 1;
}
/* Inset focus rings stay visible beside the sidebar and within mobile flyouts. */
#civicrm-menu a:focus-visible {
  outline: 2px solid currentcolor;
  outline-offset: -3px;
}
#civicrm-menu input:is(#crm-qsearch-input, #crm-menubar-drilldown):focus-visible {
  outline: 2px solid var(--crm-focus-color);
  outline-offset: -2px;
}
/* Core controls the mobile drawer's position, disclosure and focus order. */
@media (width < 768px) {
  #crm-menubar-state:checked ~ #civicrm-menu {
    background: var(--crm-menubar-bg);
  }
  #crm-menubar-state:checked ~ #civicrm-menu li > a {
    text-align: start;
    color: var(--crm-menubar-ink);
  }
  #crm-menubar-state:checked ~ #civicrm-menu li > a:is(:hover, :focus, .highlighted) {
    background-color: var(--crm-menubar-accent);
    color: #fff;
  }
  #crm-menubar-state:checked ~ #civicrm-menu ul {
    background: var(--crm-menubar-dropdown-bg);
  }
}
`;
