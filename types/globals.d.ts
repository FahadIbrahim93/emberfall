/* Ambient globals for the browser scripts that tsc type-checks today.
   js/mirror-public.js is the first module under the client check; a global
   it sets or reads goes here, with the shape the script actually assigns. */
interface Window {
  /* Set by js/mirror-public.js before cloud.js boots: this page is framed
     (Bounty Board / framed arcade), so auth chrome and install prompts hide. */
  EMBERFALL_PORTAL?: boolean;
}
