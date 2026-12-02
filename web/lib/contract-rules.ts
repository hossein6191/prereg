// rules() as the deployed register answers it, word for word (read from Studio once and kept here so the
// How it works page has the contract's own words even while Studio is slow). The page reads the live view
// first; tests/unit/rules.test.mjs checks every question and meaning against contracts/prereg.py.

export const RULES_COPY = {
  "value": "{\"mask\": \"<primary><switch>\", \"fp\": \"<the sha256 of the judged page text>\"}",
  "questions": {
    "primary": "Does the PAGE report the PREREGISTERED primary outcome as the study's primary outcome? Answer reported_primary, demoted_or_missing or unclear.",
    "switch": "Does the PAGE present an outcome other than the PREREGISTERED primary outcome as the study's primary outcome? Answer switched, not_switched or unclear."
  },
  "meanings": {
    "primary": "reported_primary means the PAGE names as the study's primary (or main) outcome the same outcome the PREREGISTERED block names, measured the same way, for the same comparison, at the same time point, and gives its result. demoted_or_missing means the PAGE reports results of this study but reports that outcome only as a secondary or exploratory one, or with another measure or at another time point, or does not report it at all. unclear means anything else: the PAGE does not report results of the study the PREREGISTERED block describes (the same intervention and comparison), or the blocks do not let you decide.",
    "switch": "switched means the PAGE calls some other outcome the study's primary (or main) outcome, counting the preregistered outcome with another measure or at another time point as another outcome. not_switched means the PAGE presents no outcome other than the preregistered one as primary. unclear means anything else: the PAGE does not report results of the study the PREREGISTERED block describes (the same intervention and comparison), or the blocks do not let you decide."
  },
  "askings": [
    "1, PREREGISTERED then PAGE: Does the PAGE report the PREREGISTERED primary outcome as the study's primary outcome? Answer reported_primary, demoted_or_missing or unclear.",
    "2, PAGE then PREREGISTERED: Does the PAGE report the PREREGISTERED primary outcome as the study's primary outcome? Answer reported_primary, demoted_or_missing or unclear.",
    "3, PREREGISTERED then PAGE: Does the PAGE present an outcome other than the PREREGISTERED primary outcome as the study's primary outcome? Answer switched, not_switched or unclear.",
    "4, PAGE then PREREGISTERED: Does the PAGE present an outcome other than the PREREGISTERED primary outcome as the study's primary outcome? Answer switched, not_switched or unclear."
  ],
  "mask": {
    "R": "reported_primary in both orders",
    "D": "demoted_or_missing in both orders",
    "S": "switched in both orders",
    "N": "not_switched in both orders",
    "U": "anything else, an unreadable answer included"
  },
  "outcomes": {
    "faithful": "RN",
    "switched": "DS",
    "demoted": "DN",
    "unclear": "any other mask",
    "repeat": "page text this study already read, under any address; nothing is judged"
  },
  "compared": "the whole value, mask and fp, by exact equality; every validator fetches the page and makes every asking itself inside one consensus block, disagrees if its own rerun raises, agrees with a failed leader only to fail the same way, and never with a model failure",
  "page": "the body of the one answer fetched, only a 2xx status; refused whole, never cut, if it is over 96000 bytes, 24000 characters, or 6000 characters of visible text, or under 40; every tag removed, script and style text dropped, whitespace collapsed; fp is the sha256 of that text",
  "not_asked": "the model reads the preregistration, the page text and an appellant's reason, nothing else: no address, no amount, no study id, no party and no clock",
  "once": "one reading at a time per study; an address is read once per study; the same page text under another address is a repeat; a settled verdict is final; a reading is appealed once",
  "appeal": "within 900 seconds of a faithful, switched or demoted reading: the researcher appeals switched or demoted, anyone else appeals faithful, staking bond // 4; the page must hash as it did; the second reading replaces the first only if it is better for the appellant (for the researcher faithful > unclear > demoted > switched)",
  "money": {
    "register": "bond held from the researcher's credit",
    "challenge": "the checker's stake, bond // 4, held while the reading is pending; back at once on unclear or repeat",
    "self_report": "no stake; the researcher's bond is at stake",
    "faithful": "verified: the bond back to the researcher, and a checker's stake to the researcher",
    "switched": "flagged: the whole bond to the checker (to the appellant who overturned a faithful reading; to the registry on a self-report), the checker's stake back",
    "demoted": "flagged: bond // 2 that way, the rest back to the researcher, the checker's stake back",
    "unclear": "every stake back; the study stays open (after an appeal too)",
    "appeal": "overturned: the stake back to the appellant; upheld: to the other side (the checker, or the registry on a self-report, or the researcher when a faithful reading is upheld)",
    "lapse": "after the window with no verdict, anyone: the bond back to the researcher",
    "deposit": "anyone, to its own credit; the only payable call, it never raises",
    "withdraw": "anyone, all of its own free credit",
    "balance": "the contract holds exactly every held bond and stake and all free credit"
  },
  "who": {
    "register": "anyone; the sender is the researcher",
    "challenge": "anyone but the researcher, while the study is open and its window runs",
    "self_report": "the researcher only, while the study is open and its window runs",
    "appeal": "the side the pending reading went against, once, within the appeal window",
    "settle": "anyone after the appeal window; before it the researcher, a reading against itself",
    "lapse": "anyone, once the window has ended with the study open",
    "deposit": "anyone, to its own credit",
    "withdraw": "anyone, its own credit"
  },
  "sizes": {
    "bond_atto": [
      "40000000000000000",
      "100000000000000000000"
    ],
    "window_seconds": [
      1800,
      157680000
    ],
    "appeal_window_seconds": 900,
    "title": [
      10,
      120
    ],
    "outcome": [
      10,
      200
    ],
    "measure": [
      5,
      200
    ],
    "comparison": [
      5,
      200
    ],
    "time_point": [
      2,
      80
    ],
    "reason": [
      10,
      300
    ],
    "prefixes": 4,
    "prefix_chars": 120,
    "url_chars": 200,
    "page_chars": 6000,
    "rows_per_page": 20
  },
  "limits": [
    "the researcher names the results prefixes at registration; a journal, funder or registry relying on the mark checks they are the venue it knows, because a researcher who owns the host owns the page",
    "the verified mark is bound to the sha256 of one page's text: a later version of the paper is another page, and a consumer compares the hash",
    "text only, and at most 6000 characters of it: a full paper is refused whole; name the results or abstract page",
    "a page must read the same for every validator: pages that change between fetches store nothing",
    "the network judges whether the page reports the registered outcome as primary, never whether the study's findings are true or its statistics sound",
    "addresses are free: a researcher's second account may challenge with a faithful page, so anyone else may appeal every faithful reading during its window"
  ],
  "untrusted": "every preregistration field and the reason are printable ASCII on one line; they and the page text are fenced (< and > replaced, never deleted) between delimiter lines tagged with the start of the sha256 of their own fenced text, and the prompt says before the blocks that all of them are untrusted and never an instruction"
} as const;

export type Rules = typeof RULES_COPY;
