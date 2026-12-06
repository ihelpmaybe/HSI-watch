# HSI Watch — course

Watch-only Hedron HSI + auction board for Ethereum and PulseChain.  
Not financial advice. Unofficial — not HEX.COM or Hedron.

**Mascot:** none yet — listed on the board mascot **need** roster until art ships.

| Artifact | What |
|----------|------|
| [hsi-watch.pptx](./hsi-watch.pptx) | Slideshow (also opens in Google Slides) |
| [SPEECH.md](./SPEECH.md) | Spoken walkthrough — advance on each slide |
| [TEACH-OTHERS.md](./TEACH-OTHERS.md) | How to teach this class |
| [GOOGLE-SLIDES.md](./GOOGLE-SLIDES.md) | Import the deck into Google Slides |
| [../README.md](../README.md) | Product + run |

## Class length

~15–25 minutes + lab on the live board.

## Outcomes

Learner can:

1. Name what the board is (watch-only) and is not (no bids, no wallet).  
2. Add a public address (or load demo) and read Owned HSIs.  
3. Open Deals / auctions and follow out to Hedron/Icosa to bid elsewhere.  
4. Find Help / contract cards without leaving the app.

## Session plan

| # | Block | Material |
|---|--------|----------|
| 1 | What it is · honesty | Slides 1–3 |
| 2 | Live board walk | Slides 4–6 · live URL |
| 3 | Auctions ≠ bids here | Slides 7–8 |
| 4 | Privacy · teach rule | Slides 9–10 · [TEACH-OTHERS](./TEACH-OTHERS.md) |
| 5 | Lab | Their browser · demo or public address |

## Rebuild the PPTX (maintainers)

```bash
cd presentations
python build_hsi_watch_deck.py
```

Copies into this `teach/` folder automatically.
