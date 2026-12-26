/** Whether a dialog or confirmation is on screen, for page-wide keyboard shortcuts. */
export const hasOpenDialog = () =>
  document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
