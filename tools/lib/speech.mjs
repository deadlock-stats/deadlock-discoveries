/** When a hero, a trooper or an announcer says something: the rules and the names of the sounds, never the words. */
import { parseKv3, present } from "./parse.mjs";

const same = (values) => values.every((value) => JSON.stringify(value) === JSON.stringify(values[0]));

/** The file's data without Source 2 Viewer's headline. */
export const dataOf = (text) => parseKv3(text.slice(text.indexOf("\n", text.indexOf('Data for block "DATA"'))));

function lines(responses, isHidden) {
  const spoken = (responses ?? []).filter(({ m_value }) => !isHidden(m_value));
  if (!spoken.length) return {};
  const details = spoken.map(({ m_type, m_params = {}, m_flWeight, m_bFirst }) =>
    present({
      type: m_type === "SPEAK" ? undefined : m_type.toLowerCase(),
      delay: m_params["m_predelay.start"] ?? m_params["m_delay.start"],
      respeak_delay: m_params["m_respeakdelay.start"],
      once: m_params.m_bSpeakOnce,
      cancels_current: m_params.m_bCancelExisting,
      weight: m_flWeight,
      first: m_bFirst,
    }),
  );
  if (same(details)) return { ...details[0], says: spoken.map(({ m_value }) => m_value) };
  return { says: spoken.map(({ m_value }, i) => ({ sound: m_value, ...details[i] })) };
}

function rules(groups, isHidden) {
  const found = [];
  for (const group of groups ?? []) {
    const { m_name, m_pEmbeddedRule: rule = {} } = group;
    const conditions = rule.m_Requirements ?? [];
    if ((m_name && isHidden(m_name)) || conditions.some(isHidden)) continue;
    const spoken = lines(group.m_responses, isHidden);
    const then = rules(group.m_children, isHidden);
    if (!spoken.says && !then.length) continue;
    found.push({
      ...present({
        name: m_name,
        when: conditions.length ? conditions : undefined,
        heard_by: rule.m_recipientFilter,
        rule_delay: rule["m_predelay.start"],
        cooldown: rule["m_cooldown.start"],
        rule_respeak_delay: rule["m_respeakDelay.start"],
        match_once: rule.m_bMatchOnce,
        in_order: group.m_bSequential,
        no_repeat: group.m_bNoRepeat,
      }),
      ...spoken,
      ...(then.length && { then }),
    });
  }
  return found;
}

/** One entry per rule file. The conditions are kept apart, since the files share them by name. */
export function speech(files, isOut) {
  const dropped = new Set();
  for (const file of Object.values(files)) {
    for (const { m_name, m_matchExpr } of file.m_Requirements ?? []) if (isOut(String(m_matchExpr))) dropped.add(m_name.toLowerCase());
  }
  const isHidden = (text) => isOut(text) || dropped.has(text.toLowerCase());
  const spoken = {};
  const conditions = {};
  const priorities = {};
  for (const [path, file] of Object.entries(files)) {
    const speaker = /([^/]+)\.vrr$/.exec(path)[1].replace(/^response_rules_?/, "") || "shared";
    if (isHidden(path) || isHidden(speaker)) continue;
    for (const { m_name, m_matchKey, m_matchExpr, m_flWeight, m_recipientFilter, ...rest } of file.m_Requirements ?? []) {
      if (isHidden(m_name)) continue;
      (conditions[speaker] ??= {})[m_name] = present({
        key: m_matchKey,
        value: m_matchExpr,
        weight: m_flWeight,
        heard_by: m_recipientFilter,
        delay: rest["m_predelay.start"],
        respeak_delay: rest["m_respeakDelay.start"],
      });
    }
    Object.assign(priorities, file.m_ConceptPriorities);
    const found = rules(file.m_ResponseGroups, isHidden);
    const extra = Object.entries(file.m_additionalTemplateResponseLines ?? {}).map(([name, responses]) => [name, lines(responses, isHidden).says]);
    if (!found.length) continue;
    spoken[speaker] = present({
      speaker: file.m_speakerType,
      actor: file.m_actorName,
      template_lines: extra.length ? Object.fromEntries(extra) : undefined,
      rules: found,
    });
  }
  return { spoken, conditions, priorities };
}
