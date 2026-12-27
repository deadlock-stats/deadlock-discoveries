# Assets

Every file path in the game's main archive (`pak01_dir.vpk`), one list per file type, one path per line. The files themselves are not here.

| File | Content |
| --- | --- |
| `vmdl.txt` | Models |
| `vmat.txt`, `vtex.txt` | Materials, images |
| `vpcf.txt`, `vsnap.txt` | Particle effects and their snapshots |
| `vsnd.txt`, `vsndevts.txt`, `vsndstck.txt` | Sounds, sound events, sound stacks |
| `vnmclip.txt`, `vnmgraph.txt`, `vnmskel.txt`, `vnmvar.txt` | Animation clips, graphs, skeletons, graph variations |
| `vxml.txt`, `vcss.txt`, `vsvg.txt` | Interface layouts, style sheets, icons |
| `vdata.txt`, `vrr.txt`, `vcd.txt` | Tables, speech rules, conversations |

The rest are types with few files. [`coverage/files.json`](../coverage/README.md) says for every type where its content is in `data/`, or why it is not.
