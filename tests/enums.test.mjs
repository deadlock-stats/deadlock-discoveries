import assert from "node:assert/strict";
import { test } from "node:test";

import { enumerations, protoEnums, schemaEnum } from "../tools/lib/enums.mjs";

test("reads an enumeration of a class file with its negative and equal numbers, and skips classes", () => {
  const text = 'enum EAbilitySlots_t : uint16_t\n{\n\t// MPropertyFriendlyName = "None = 5"\n\tESlot_Invalid = -1,\n\tESlot_First = 0,\n\tESlot_1 = 0,\n};\n';
  assert.deepEqual(schemaEnum(text), ["EAbilitySlots_t", { ESlot_Invalid: -1, ESlot_First: 0, ESlot_1: 0 }]);
  assert.deepEqual(schemaEnum("enum C_Brew::EState : uint64_t\n{\n\tIN_ZIPLINE = 72057594037927936,\n};\n"), ["C_Brew::EState", { IN_ZIPLINE: "72057594037927936" }]);
  assert.equal(schemaEnum("class CitadelAbilityVData\n{\n\tint32 m_iMaxLevel; // = 1\n};\n"), undefined);
});

test("an enumeration inside a message carries the message's name, and fields are no values", () => {
  const text = `enum EMode {
	k_Normal = 1;
}

message CMsgMatch {
	message Player {
		enum EGoldSource {
			option allow_alias = true;
			k_ePlayers = 1;
		}

		optional uint32 gold = 1 [default = 3];
	}

	oneof kind {
		uint32 a = 4;
	}

	enum EOutcome {
		k_eWin = 0;
	}
}
message CMsgEmpty {}
enum ELast {
	k_Last = 9 [(note) = "x"];
}
`;
  assert.deepEqual(protoEnums(text), {
    EMode: { k_Normal: 1 },
    "CMsgMatch.Player.EGoldSource": { k_ePlayers: 1 },
    "CMsgMatch.EOutcome": { k_eWin: 0 },
    ELast: { k_Last: 9 },
  });
});

test("splits game, engine and message numbers, without Steam's, and lists each once", () => {
  const enumeration = (name, value, number) => `enum ${name} : uint8_t\n{\n\t${value} = ${number},\n};\n`;
  const found = enumerations({
    "DumpSource2/schemas/animlib/EMode.h": enumeration("EMode", "Engine", 1),
    "DumpSource2/schemas/client/EMode.h": enumeration("EMode", "Shared", 1),
    "DumpSource2/schemas/server/EMode.h": enumeration("EMode", "ServerOnly", 2),
    "DumpSource2/schemas/animlib/Blend.h": enumeration("Blend", "Add", 1),
    "Protobufs/citadel_usermessages.proto": "enum CitadelUserMessageIds {\n\tk_EUserMsg_Damage = 300;\n}\n",
    "Protobufs/steammessages_base.proto": "enum ESteam {\n\tk_Steam = 1;\n}\n",
  });
  assert.deepEqual(found, {
    game: { EMode: { Shared: 1, ServerOnly: 2, Engine: 1 } },
    engine: { Blend: { Add: 1 } },
    messages: { CitadelUserMessageIds: { k_EUserMsg_Damage: 300 } },
  });
});
