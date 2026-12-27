# Coverage

Says for every file type and table field of the game where it is in `data/`, or why it is not.

| File | Content |
| --- | --- |
| `files.json` | File types in the main archive |
| `maps.json` | File types in the archives of the maps |
| `loose_files.json` | Files next to the archives |
| `tables.json` | Entries and fields of the game's tables, and which did not come over |

Example from `files.json`:

```json
"vpcf": {
  "files": 18388,
  "released": 16954,
  "in_data": ["effects/particles"],
  "not_in_data": "the full settings of every part: over 500 MB"
}
```

`files` is how many the game has, `released` how many are left without unreleased content. The refresh reports a file type nobody has looked at yet.
