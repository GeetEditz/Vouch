# Third-party notices

Every third-party source of interface code or assets in this repository.

## Component source copied into this repository

| Files | Source | Licence | Notes |
| --- | --- | --- | --- |
| `components/ui/{avatar,badge,button,checkbox,command,dialog,dropdown-menu,input,label,popover,radio-group,select,sheet,skeleton,slider,switch,table,tabs,textarea,tooltip}.tsx` | [shadcn/ui](https://github.com/shadcn-ui/ui) | MIT, © 2023 shadcn | Restyled |
| Colour tokens in `app/globals.css` | [shadcnblocks Vercel theme](https://www.shadcnblocks.com), by tweakcn | Registry theme | Values replaced with DESIGN.md's |
| `components/ui/floating-dock.tsx` | [Aceternity UI](https://ui.aceternity.com/components/floating-dock) | [Aceternity licence](https://ui.aceternity.com/licence) | Use in end products is allowed; **redistributing the source is not**. Keep this repository private, or replace the dock first. |
| `components/ui/animated-number.tsx`, `components/ui/faq-accordion.tsx` | [Vengeance UI](https://github.com/Ashutoshx7/VengenceUI) | MIT, © 2025-2026 Ashutoshx7 | Modified |
| `components/ui/interactive-hover-link.tsx` | [ObsidianUI](https://github.com/Atharvsinh-codez/ObsidianUI) | MIT, © 2026 ObsidianUI | Modified |
| `components/ui/theme-toggle.tsx` | [Skiper UI](https://skiper-ui.com) free `skiper4`, after [Theme Toggles](https://github.com/AlfieJones/theme-toggles) by Alfie Jones | Free with attribution to Skiper UI (stated in the component); Theme Toggles is MIT | The site's general terms also restrict redistribution; same caution as the dock |

`components/ui/hold-to-confirm.tsx` is our own. An earlier version based on atomix/ui, which
publishes no licence, was removed. It remains in the git history.

## Libraries installed from npm that draw the interface

| Package | Licence |
| --- | --- |
| geist (Geist and Geist Mono fonts) | SIL Open Font License 1.1 |
| lucide-react | ISC |
| radix-ui, cmdk, sonner, next-themes, motion, @tanstack/react-table, cn, tw-animate-css | MIT |
| class-variance-authority | Apache-2.0 |

## MIT licence text

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge, publish, distribute,
sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or
substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT
OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
