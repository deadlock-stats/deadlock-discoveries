# Class IDs

Items and abilities are identified by a number, for example in match data and builds. That number is the MurmurHash2 (32 bit) of the class name with the seed `0x31415926`.

```js
import { classId } from "../tools/lib/hash.mjs";

classId("upgrade_clip_size"); // 1548066885, Extended Magazine
```

`data/hashes/class_ids.json` maps the numbers back to class names. For an ID that is missing there, hash your guess and compare.

Heroes do not use the hash. Their ID is written in the hero's entry as `m_HeroID`.

**Checked** on client 6965 (2026-12-26): the hash matches the ID of all 851 entries in `api.deadlock-api.com/v1/assets/items`.
