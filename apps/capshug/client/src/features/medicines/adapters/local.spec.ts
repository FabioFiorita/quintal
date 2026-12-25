import { testCapshugDoses } from "../../doses/adapters/testing.ts";
import { testCapshugHistory } from "../../history/adapters/testing.ts";
import { testCapshugPeople } from "../../people/adapters/testing.ts";
import { testCapshugReminders } from "../../reminders/adapters/testing.ts";
import { createLocalCapshugClient } from "./local.ts";
import { testCapshugMedicines } from "./testing.ts";

testCapshugMedicines("in-memory client", createLocalCapshugClient);
testCapshugPeople("in-memory client", createLocalCapshugClient);
testCapshugDoses("in-memory client", createLocalCapshugClient);
testCapshugHistory("in-memory client", createLocalCapshugClient);
testCapshugReminders("in-memory client", createLocalCapshugClient);
