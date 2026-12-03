window.DECISIONS = [
 {
  "id": "2026-09-29-clearloan-writeoff",
  "date": "2026-09-29",
  "source": "Dana Whitfield, Sep 29 portfolio check-in",
  "text": "Clearloan Financing written off: base 0x, nothing more expected. Stays Active (as in the CRM) until the founder call.",
  "directs": [
   {
    "company": "Clearloan Financing",
    "investment": "Growth Notes",
    "set": {
     "baseMult": 0,
     "base": 0,
     "up": 0
    },
    "note": "Written off at the September 29 portfolio check-in. Still active in the CRM."
   }
  ]
 },
 {
  "id": "2026-09-29-gridline-2029",
  "date": "2026-09-29",
  "source": "Dana Whitfield, Sep 29 check-in (Marcus Reyes confirmed)",
  "text": "Gridline Robotics exit moved from 2026 to 2029.",
  "directs": [
   {
    "company": "Gridline Robotics",
    "investment": "Seed-2",
    "set": {
     "exit": 2029
    },
    "note": "Exit 2029, confirmed by Marcus Reyes."
   }
  ]
 },
 {
  "id": "2026-10-09-funds-paidin",
  "date": "2026-10-09",
  "source": "Alex Moreno, after the Oct 8 check-in",
  "text": "Funds paid-in synced to the cash sheet where it shows more called than the model. Only raised, never lowered.",
  "funds": [
   {
    "code": "TMF3",
    "set": {
     "paidIn": 264331.0
    }
   },
   {
    "code": "PCO3",
    "set": {
     "paidIn": 697473.0
    }
   },
   {
    "code": "RLV1",
    "set": {
     "paidIn": 209717.0
    }
   }
  ]
 },
 {
  "id": "2026-10-09-asg2-nav-brl",
  "date": "2026-10-09",
  "source": "Alex Moreno, Oct 9",
  "text": "ASG2 (Atlantica Social Growth II) NAV read as BRL and converted at 5.24 BRL/USD. To confirm with the back office.",
  "funds": [
   {
    "code": "ASG2",
    "set": {
     "navIn": 1693469.22
    },
    "note": "NAV treated as BRL and converted at 5.24. Pending back-office confirmation."
   }
  ]
 },
 {
  "id": "2026-10-14-bloomwell-distribution",
  "date": "2026-10-14",
  "source": "Dana Whitfield, Oct 14 (founders' confirmation)",
  "text": "Bloomwell wind-down: distribution confirmed at $28,450.00 (11 cents on the $250,000 invested). Transfer pending, so counted as a 2026 inflow.",
  "directs": [
   {
    "company": "Bloomwell",
    "investment": "Series Seed",
    "set": {
     "status": "Active",
     "exit": 2026,
     "nav": 28450.0,
     "baseMult": 0.1138,
     "base": 28450.0,
     "up": 28450.0,
     "confirmed": true
    },
    "note": "Wind-down distribution of $28,450.00 confirmed by the founders."
   }
  ]
 },
 {
  "id": "2026-10-16-backoffice-jun30",
  "date": "2026-10-16",
  "source": "Alex Moreno, Oct 16: match the back-office book (June 30, 2026)",
  "text": "Actuals synced to the back-office book as at June 30, 2026 (the book of record): fund paid-in and received to date in booked USD; the Lumen Literacy and Ledgerly rounds set to their booked cost; Solano Credit Notes added.",
  "funds": (window.BACKOFFICE_SYNC || { funds: [] }).funds,
  "directs": [
   {
    "company": "Lumen Literacy",
    "investment": "Series A-2",
    "set": {
     "deployed": 671905.0,
     "base": 671905.0,
     "up": 1007857.5
    },
    "note": "Back office books the BRL tranche at its booked USD cost. Multiples kept (1x base, 1.5x up)."
   },
   {
    "company": "Ledgerly",
    "investment": "Pre Seed",
    "set": {
     "deployed": 245200.0,
     "base": 122600.0,
     "up": 122600.0
    },
    "note": "Both rounds scaled to the back-office booked total. 0.5x kept."
   },
   {
    "company": "Ledgerly",
    "investment": "Bridge",
    "set": {
     "deployed": 490400.0,
     "base": 245200.0,
     "up": 245200.0
    },
    "note": "Scaled to the back-office booked total with the Pre Seed (see that line). 0.5x kept."
   }
  ],
  "directsAdd": [
   {
    "company": "Solano Credit Notes",
    "investment": "Convertible note (certificates)",
    "type": "Convertible / bridge",
    "date": "2023-05",
    "status": "Active",
    "exit": null,
    "deployed": 214560,
    "nav": 227400,
    "returned": 131200,
    "baseMult": null,
    "base": 0,
    "up": 0,
    "basis": null,
    "note": "In the back-office book and the cash sheet, but missing from the CRM and the directs sheet. No exit year or multiple yet."
   }
  ]
 },
 {
  "id": "2026-10-29-directs-feedback",
  "date": "2026-10-29",
  "source": "Dana Whitfield, Oct 29 feedback on the site",
  "text": "Tidewater Finance upside set equal to base. Brightpath's current NAV set to the $40K recovery. Ostrava Ed Series A-1 marked inactive.",
  "directs": [
   {
    "company": "Tidewater Finance",
    "investment": "Series C-1",
    "set": {
     "up": 2400000
    },
    "note": "Upside set equal to base, since the exit amount is known."
   },
   {
    "company": "Brightpath LLC",
    "investment": "Bridge",
    "set": {
     "nav": 40000
    },
    "note": "Wind-down. Recovery capped at $40K, so NAV is the $40K."
   },
   {
    "company": "Ostrava Ed",
    "investment": "Series A-1",
    "set": {
     "status": "Inactive"
    },
    "note": "Not active in the CRM. Written off."
   }
  ]
 }
];
