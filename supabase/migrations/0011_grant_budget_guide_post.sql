-- Draft Owner Copy Update: Add "How to Build Your First Grant Budget" guide to public.posts
-- Safe to apply multiple times (on conflict do nothing).

insert into public.posts (
  id,
  slug,
  title,
  summary,
  category,
  kind,
  reading_time,
  guide_document_note,
  body_markdown,
  published,
  published_at
)
values (
  '70000000-0000-4000-8000-000000000004',
  'how-to-build-your-first-grant-budget',
  'How to Build Your First Grant Budget (and the Budget Narrative That Goes With It)',
  'Funders read your budget as closely as your story. Learn how to price your program, include fair staff and admin costs, and explain every line clearly.',
  'Grants',
  'Guide',
  '6 min read',
  '[ADD FREE GRANT BUDGET TEMPLATE (EXCEL)]',
  E'## Start from activities, not amounts\n\nStrong grant budgets mirror the activities described in your proposal narrative. Before filling out a spreadsheet, list every deliverable, workshop, distribution, or service unit promised—then price the actual inputs required to deliver it.\n\n- Link every cost line directly to a funded activity or objective.\n- Sanity-check quantities, unit costs, and delivery timelines against real vendor quotes.\n- Keep assumptions consistent across your narrative, workplan, and budget sheet.\n\n## Personnel, level of effort, and direct vs. administrative costs\n\nUnder-budgeting staff time or overhead leaves your organisation absorbing unfunded costs mid-grant. Allocate salaries using realistic level-of-effort percentages, and separate direct program delivery costs from shared administrative costs according to the funder''s rules.\n\n- Document role, annual salary or hourly rate, percentage of time allocated, and fringe benefits.\n- Distinguish direct program expenses (supplies, travel, stipends) from indirect or administrative costs.\n- Track any in-kind donations or matching contributions clearly if the funder requests cost-share.\n\n## Writing the budget narrative and checking funder limits\n\nA clear budget narrative answers how each number was calculated before a reviewer has to guess. Always verify caps on administrative rates, equipment purchases, or unallowable expenses prior to submission.\n\n- Show simple math for every major line (for example, 12 monthly distributions x supplies per event).\n- Flag partial funding sources so reviewers see how the full program stays sustainable.\n- Double-check arithmetic, totals, and funder-imposed percentage caps against the RFP guidelines.',
  true,
  '2026-12-15T00:00:00.000Z'
)
on conflict (slug) do nothing;
