import { GOALS } from "../lib/voice.js";
import { getProfile, updateProfile } from "../lib/store.js";

export function renderGoalPicker(legend) {
  const current = getProfile().goal;
  return `
    <fieldset class="goal-picker">
      <legend>${legend}</legend>
      ${Object.entries(GOALS)
        .map(
          ([id, goal]) => `
        <label class="chip">
          <input type="radio" name="goal" value="${id}" ${id === current ? "checked" : ""} />
          <span>${goal.label}</span>
        </label>`,
        )
        .join("")}
    </fieldset>`;
}

export function wireGoalPicker(root, onChange) {
  root.querySelector(".goal-picker")?.addEventListener("change", (event) => {
    updateProfile({ goal: event.target.value });
    onChange?.(event.target.value);
  });
}
