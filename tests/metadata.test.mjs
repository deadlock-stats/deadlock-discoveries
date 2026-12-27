import assert from "node:assert/strict";
import { test } from "node:test";

import { download, namedLists, networkFields, scriptFunctions } from "../tools/lib/metadata.mjs";

test("a script function gives what it takes, with its preset, and what it returns", () => {
  const text = `// scope_name = server.dll

// fingerprint = 1
CTrigger_API
{
	// m_FriendlyName = "Find"
	// m_Description = "Finds \"all\" of them."
	// pulse_inflows = default
	input Find(PVAL_EHANDLE:trigger _Target "trigger", PVAL_INT nMax "Max" = 255, PVAL_COLOR_RGB c "C" = ["PVAL_COLOR_RGB",[255,0,0]]) -> (PVAL_ARRAY:PVAL_ENUM:ELane retval "Result");

	output OnEnd -> (null);
}
`;
  assert.deepEqual(scriptFunctions(text), {
    CTrigger_API: {
      Find: { kind: "input", name: "Find", description: 'Finds \\"all\\" of them.'.replaceAll("\\", ""), takes: { _Target: "ehandle trigger", nMax: "int = 255", c: "color_rgb = [255,0,0]" }, gives: { retval: "array enum ELane" } },
      OnEnd: { kind: "output" },
    },
  });
});

test("network fields keep their notes without places in memory, and rules about other fields are left out", () => {
  const text = "CPlayer\n\tnetwork class\n\texclude by name: m_x\n\toverrides: CBase::m_f removeAll \n\tGameTime_t m_t (sent as: float32; priority: 32; embedded field offset delta: 8)\n\tCHandle< CNode > m_h\n\nCEmpty\n\tnetwork class\n";
  assert.deepEqual(networkFields(text), { CPlayer: { m_t: { type: "GameTime_t", sent_as: "float32", priority: "32" }, m_h: { type: "CHandle< CNode >" } } });
});

test("lists of the same name stay apart, and empty ones go", () => {
  const text = 'GameStartup "A" // src/game/a.cpp\n\ta.vmat\n\nGameStartup "A" // src/game/b.cpp\n\tb.vmat\n\nGameStartup "C" // src/game/c.cpp\n\t// resources = null\n';
  assert.deepEqual(namedLists(text, "files"), [
    { name: "A", when: "GameStartup", code: "game/a.cpp", files: ["a.vmat"] },
    { name: "A", when: "GameStartup", code: "game/b.cpp", files: ["b.vmat"] },
  ]);
  assert.deepEqual(namedLists("Hotkeys : CHotkeys // src/tools/h.cpp\n\tSave\n", "actions"), [{ name: "Hotkeys", code: "tools/h.cpp", actions: ["Save"] }]);
});

test("a download gives its size on the disk and on the way", () => {
  assert.deepEqual(download("Total number of files  : 94 \nTotal bytes on disk    : 469184571 \nTotal bytes compressed : 159471312 \n"), { files: 94, bytes: 469184571, download_bytes: 159471312 });
});
