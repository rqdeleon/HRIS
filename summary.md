### PAYROLL RULES
1. Sunday work differential — togglable multiplier (default 1.30×) applied to all hours worked on Sundays. Holiday takes precedence if both apply on the same day.
2. Holiday work differential — togglable multiplier (default 2.00×) applied to hours on declared holiday dates. Overtime on those days stacks the OT multiplier on top.
3. Holiday dates are managed as a list of YYYY-MM-DD strings stored in settings — add/remove via the UI.

Setup page — tabbed layout
The setup page is now split into 4 tabs using the Button component for tab navigation:

Tab	Contents
1. Company	- Company name, email, address
2. Organization - 	Departments + Shifts
3. Payroll Rules - 	Defaults, schedule, overtime, Sunday & holiday differentials
4. Deductions - 	PhilHealth, SSS, Pag-IBIG, tax brackets
Each tab has its own form with its own Save button — no more one giant form.

Payroll detail page
Sunday and holiday pay columns appear conditionally (only when there are records with those values), highlighted in amber and red respectively.