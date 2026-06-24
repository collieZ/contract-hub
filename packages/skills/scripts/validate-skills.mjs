import { access } from 'node:fs/promises';

const skills = [
  'contracthub-task-helper/SKILL.md',
  'contracthub-backend-sync/SKILL.md',
  'contracthub-frontend-consume/SKILL.md',
];

for (const skill of skills) {
  await access(new URL(`../${skill}`, import.meta.url));
}

console.log(`Validated ${skills.length} ContractHub skill templates.`);
