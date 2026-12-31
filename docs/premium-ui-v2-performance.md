# Matje lokale e performancës — Premium UI 2.0

Matja u bë në serverin lokal të zhvillimit, pas hyrjes, në faqen `/paneli`.

- DOMContentLoaded: 332 ms
- Load event: 762 ms
- LCP: nuk u kap në këtë matje, sepse Performance API nuk ktheu hyrje `largest-contentful-paint`
- INP dhe CLS: nuk u matën në këtë kalim

Këto shifra janë nga një ngarkim lokal zhvillimi. Nuk janë rezultat i një deployment-i HTTPS dhe nuk duhen lexuar si LCP, INP ose CLS të arritura.
