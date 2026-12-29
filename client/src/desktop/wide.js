// Whether the window an element is in is wide enough to show its panes side by side (lg in tailwind.config.js)
export const inWideWindow = (element) => element.closest(".window-body").clientWidth >= 960;
