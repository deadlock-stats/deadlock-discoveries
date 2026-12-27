import assert from "node:assert/strict";
import { test } from "node:test";

import { speech } from "../tools/lib/speech.mjs";

const say = (value, params = {}) => ({ m_type: "SPEAK", m_value: value, m_params: params });
const isOut = (text) => /secret/i.test(text);

test("rules keep their conditions and share what all their lines have in common", () => {
  const files = {
    "scripts/talker/response_rules_haze.vrr": {
      m_speakerType: "player",
      m_Requirements: [{ m_name: "IsHaze", m_matchKey: "classname", m_matchExpr: "hero_haze" }],
      m_ResponseGroups: [
        {
          m_pEmbeddedRule: { m_Requirements: ["IsHaze"] },
          m_children: [
            { m_name: "Same", m_responses: [say("a", { "m_predelay.start": 0.5, "m_respeakdelay.start": 3 }), say("b", { "m_predelay.start": 0.5, "m_respeakdelay.start": 3 })] },
            { m_name: "Mixed", m_responses: [say("c"), { ...say("d"), m_flWeight: 50 }] },
          ],
        },
      ],
    },
  };
  const { spoken, conditions } = speech(files, isOut);
  assert.deepEqual(conditions, { haze: { IsHaze: { key: "classname", value: "hero_haze" } } });
  assert.deepEqual(spoken.haze.rules, [
    { when: ["IsHaze"], then: [{ name: "Same", delay: 0.5, respeak_delay: 3, says: ["a", "b"] }, { name: "Mixed", says: [{ sound: "c" }, { sound: "d", weight: 50 }] }] },
  ]);
});

test("a rule goes when its condition names something unreleased, whatever the condition is called", () => {
  const files = {
    "scripts/talker/response_rules.vrr": { m_Requirements: [{ m_name: "PingedFour", m_matchKey: "target", m_matchExpr: "hero_secret" }] },
    "scripts/talker/response_rules_haze.vrr": {
      m_ResponseGroups: [
        { m_name: "One", m_pEmbeddedRule: { m_Requirements: ["pingedfour"] }, m_responses: [say("a")] },
        { m_name: "Two", m_responses: [say("secret_line"), say("b")] },
      ],
    },
    "scripts/talker/response_rules_secret.vrr": { m_ResponseGroups: [{ m_name: "Three", m_responses: [say("c")] }] },
  };
  const { spoken, conditions } = speech(files, isOut);
  assert.deepEqual(conditions, {});
  assert.deepEqual(spoken, { haze: { rules: [{ name: "Two", says: ["b"] }] } });
});
