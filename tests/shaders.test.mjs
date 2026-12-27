import assert from "node:assert/strict";
import { test } from "node:test";

import { shaderSettings } from "../tools/lib/shaders.mjs";

const four = (list) => `[ ${list} ]`;
const FEATURES = `
	m_description = "Glass"
	m_programData = 
	{
		m_staticComboArray = 
		[
			{
				m_szName = "F_LAYERS"
				m_nMin = 0
				m_nMax = 1
				m_stringArray = 
				[
					"Two, side by side",
					"Three",
				]
				m_szAliasName = "Blend"
			},
			{
				m_szName = "F_SNOW"
				m_nMin = 0
				m_nMax = 1
				m_szAliasName = ""
			},
		]
		m_staticComboRuleArray = 
		[
			{
				m_rule = "VFX_RULE_REQUIRES"
				m_argIndexArray = 
				[
					1, 0, -1, -1,
				]
				m_argValueArray = 
				[
					-1, 1, -1, -1,
				]
				m_nExtraRuleData = 
				[
					1, 2, -1, -1,
				]
				m_szErrorString = "Snow needs three layers"
			},
			{
				m_rule = "VFX_RULE_ALLOW_NUM"
				m_argIndexArray = 
				[
					0, 1, -1, -1,
				]
				m_argValueArray = 
				[
					-1, -1, -1, -1,
				]
				m_nExtraRuleData = 
				[
					1, 2, -1, -1,
				]
				m_szErrorString = ""
			},
		]
	}
`;
const setting = (name, group, shown, type, [value, min, max], more = "") => `		{
			m_szName = "${name}"
			m_szUiGroup = "${group}"
			m_uiType = ${shown}
			m_type = ${type}
${more}			m_flDefault = ${four(value)}
			m_flMin = ${four(min)}
			m_flMax = ${four(max)}
		},
`;
const OPEN = ["-1000000000.0, -1000000000.0, -1000000000.0, -1000000000.0", "1000000000.0, 1000000000.0, 1000000000.0, 1000000000.0"];
const PIXEL = `
	m_variableDescriptionArray = 
	[
${setting("g_flSmoke", "Smoke,10 / Speed,5 / 20", 1, 1, ["0.5, 0.0, 0.0, 0.0", "0.0, 0.0, 0.0, 0.0", "4.0, 1.0, 1.0, 1.0"])}${setting("g_vTint", "", 2, 3, ["1.0, 0.5, 0.0, 0.0", ...OPEN])}${setting("g_vHidden", "", 0, 4, ["0.0, 0.0, 0.0, 0.0", ...OPEN])}	]
`;

test("a shader gives its switches, the rules between them and its settings, without what only the engine fills in", () => {
  const { glass } = shaderSettings({ "shaders/vfx/glass_pc_50_features.vcs": FEATURES, "shaders/vfx/glass_pc_50_ps.vcs": PIXEL });
  assert.equal(glass.description, "Glass");
  assert.deepEqual(glass.features, { F_LAYERS: { label: "Blend", min: 0, max: 1, options: ["Two, side by side", "Three"] }, F_SNOW: { min: 0, max: 1 } });
  assert.deepEqual(glass.rules, [
    { rule: "requires", of: ["F_SNOW", "F_LAYERS=1"], says: "Snow needs three layers" },
    { rule: "allow_num", allowed: 1, of: ["F_LAYERS", "F_SNOW"] },
  ]);
  assert.deepEqual(glass.settings, {
    g_flSmoke: { group: "Smoke / Speed", type: "number", default: 0.5, min: 0, max: 4 },
    g_vTint: { type: "color", default: [1, 0.5, 0] },
  });
});
