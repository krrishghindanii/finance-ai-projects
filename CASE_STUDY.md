# Case study: what I built at Occam

Krrish Ghindani, December 2026

I was at Occam from June to November 2026. Occam is a family office that invests in private funds, direct deals and private credit. I joined for the summer as the one technical person on the investment team, and they asked me to stay on through the fall. This is a short case study of the software and AI I built for them while I was there. The actual portfolio data is confidential, so I've kept names and numbers out of it.

## The problem

When I got there, the team's cash-flow planning lived in a handful of separate spreadsheets. Funds were in one workbook, direct deals in another and private credit in a third, each owned by a different person. Any time someone asked how much we could commit next year, someone had to pull all three together by hand, and nobody was fully sure the spreadsheets were right. The original ask was just a fund forecast in Excel. I pitched building it properly for each part of the portfolio and putting it all in one place, and that turned into the rest of my time there.

## The models

I started by rebuilding the fund forecast in Python, using the Takahashi-Alexander model (the one Yale developed for its endowment), and checked it against the existing workbook tab by tab. Every fund but one matched to within $10. The one that didn't had an actual mistake: a hard-coded number was pushing that fund's value below zero and overstating the portfolio. I also found that capital calls were landing one year off across every fund, fixed it in the live workbook, and reconciled the model's total uncalled capital to the portfolio manager's own number down to the dollar.

Direct deals don't follow a fund curve, so I built a separate scenario model with the portfolio team. Each company gets one outcome in one exit year, with a bear, base and bull case, and every number is a live formula, so changing one assumption updates everything. Private credit got its own model based on the floating rate each loan pays, with an expected loss in each scenario.

## The website

Once the models were solid, I built an internal website that puts everything together. It shows cash coming in, capital going out and the cash balance year by year, and anything on it can be exported to Excel. There's a scenarios page where you type in new commitments and see whether cash ever goes negative. There's an update page where you drop in a statement or spreadsheet (Excel, CSV, PDF or Word), it matches each line to the right fund or company, and it shows every proposed change before anything is applied. People can comment on any number and tag a colleague, every change is logged with who made it, and you can roll back to any earlier version. Decisions made in meetings, like moving an exit year, get recorded with the date so they don't get lost when the data refreshes.

## The AI part

The piece I'm proudest of is the assistant built into the site. It's a chat panel that runs on the Claude API. When you ask it something, it works from the same live numbers the site uses, so if you ask how much cash is free in 2027 or what happens if a fund calls early, it pulls the actual figures instead of guessing.

It can also search the team's internal files. I wrote a search index over everything in the shared folders: PDFs of fund statements, Excel models, Word docs and notes, which came to a few hundred documents and around ten thousand searchable passages. When the assistant answers, it shows which file the answer came from, so people can check it.

The assistant can make changes too, but only with a person in the loop. If you tell it a company's exit moved to 2029, it proposes the edit, shows you exactly what will change, and waits for you to confirm. Every change it makes is logged like any other edit and can be undone with one click. That mattered to the team, because nobody wanted an AI quietly editing the numbers they report on.

I also built a fallback that answers common questions (cash by year, calls and exits, lookups for any fund or company) straight from the model with no AI at all, so the site still works if the API is down. Before landing on the Claude API, I tried running an open-source model locally on the office laptop, but it was far too slow to be useful, so I dropped it.

## How I worked

We had check-ins every week with my manager and the portfolio manager, and most weeks brought a new round of changes that I tried to turn around before the next meeting. I used AI coding tools to move faster, but they weren't always accurate, especially on the finance logic. So I wrote a lot of the core code by hand, like the model formulas, the capital call timing and the reconciliations, and checked it line by line against the spreadsheets. Every number got tied back to the back-office cash-flow file or the fund statements, and when something didn't tie, I wrote down why instead of forcing it. I came in with no finance background. My manager gave me two books on private investing, I read both in the first few weeks, and I picked up the rest by building and asking a lot of questions.

## Where to see it

I rebuilt sample versions of all of this in this repo, with made-up data, so you can see how it works. The [cashflow-model](cashflow-model/) folder has the models and the full website. I'm happy to walk through any of it.
