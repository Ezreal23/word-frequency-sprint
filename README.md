# Fastest Top-10 Word Frequency Sprint

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Ezreal23/word-frequency-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Ezreal23/word-frequency-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Finds the ten most frequent lowercase words in a text (count descending,
ties in ascending byte order) as fast as Node can: one pass over the raw
bytes, short words packed base-27 into integer keys counted in a custom
open-addressing hash table over typed arrays (no string allocation on the
common path), longer words counted in a `Map` by their full text, and the
best ten kept by partial selection.

## Run

```sh
node main.ts
```

Reads the one file in `$MAKEFUN_INPUT_DIR` (or `/input`) and writes the
matching `.out` file to `$MAKEFUN_OUTPUT_DIR` (or `/output`).

## License

MIT — see [LICENSE](LICENSE).
