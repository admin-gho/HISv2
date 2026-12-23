# controls/ui — shared pieces (no Angular Material)

| File | Use |
|---|---|
| `icon.ts` | `<gho-icon>search</gho-icon>`, replaces `<mat-icon>` (uses the Material Icons / Symbols font the app already loads) |
| `spinner.ts` | `<gho-spinner [diameter]="24" />` |
| `pager.ts` | `<gho-pager [length] [pageIndex] [pageSize] [pageSizeOptions] (page)>`, emits the same shape as Material's `PageEvent` |
| `calendar.ts` | `<gho-cal [value] (picked)>`, month / month list / year list |
| `dob.ts` | `<gho-dob [value] (picked)>`, Year · Month · Day picker for birth dates |
| `data-source.ts` | `GhoTableDataSource`: `data`, `filter`, `filteredData`, `sort`, `paginator`, `pageData` |
| `toast.ts` | `ghoToast('Saved', 'success')`, replaces `MatSnackBar.open` |
| `tabs.ts` | `<gho-tabs>`, `<gho-tab>`, `ghoTabLabel`, `ghoTabContent` (content created on first use) |
| `menu.ts` | `<gho-menu>` button with a keyboard menu |
| `pop.ts` | `<gho-pop [anchor] [(open)]>` panel next to a field, drawn above everything (native `popover`) |
| `modal.ts` | `ghoModal`: keeps focus inside a dialog, returns it on close |
| `dialog.ts` | `GhoDialog.open(Component, { data })`, `GhoDialogRef`, `GHO_DIALOG_DATA` |
| `grid.ts` | `<gho-grid [rows] [cols] [filter] (rowClick)>`: sort, pages, keyboard rows |
| `suggest.ts` | `<gho-suggest>` type-ahead list |
| `date-input.ts`, `date-pop.ts` | date form field; calendar on any button |
| `load-error.ts` | `<gho-load-error what="invoices" (retry)>`: a failed load, so it never looks like an empty list |
| `_ui.scss` | tokens and mixins: `field`, `control`, `btn-primary / light / soft / danger`, `btn-icon`, `panel`, `card` |

Theme from `:root` with `--gho-primary`, `--gho-ink`, `--gho-border`, `--gho-radius`, `--gho-font`.

An icon that can be clicked goes in a real button: `<button type="button" class="gho-icon-btn" aria-label="Close"><gho-icon>close</gho-icon></button>`.

## Messages

`GHOService.openDialog(title, 's' | 'w' | 'e', html)` and `GhoMessageBox` (`reusable-dialog/message-box.ts`) show the same centred box with the
hospital logo. `await messageBox.confirm(title, text, 'Delete', 'Cancel')` asks a question. Angular Material and the CDK are not used.
