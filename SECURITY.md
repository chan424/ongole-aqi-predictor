# Security

This project is static files. It has no server, database, account, cookie or secret key.

- A Content Security Policy lets the page run only its own scripts and contact only the services it needs.
- Values from files and web services are checked, and are shown as text, never as HTML.
- Files you choose are read in your browser and are not uploaded.
- Downloaded CSV files neutralise cells that a spreadsheet could run as a formula.
- There are no third-party packages. The GitHub workflow is pinned to exact versions and can only read the code.

To report a problem, use **Security → Report a vulnerability** on this repository, or open an issue without the details and ask for contact.
