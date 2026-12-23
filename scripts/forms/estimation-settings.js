/* global chroma */
import { calculateColors, getStageColorIndex, hasOwnColors } from "../colors.js";
import { getManager, MODULE_ID } from "../context.js";
import { BaseSettingsForm } from "./base.js";

const { createNumberInput, createTextInput } = foundry.applications.fields;

const SETTING = "core.estimations";

function createInput(field, { index, localize, value }) {
	const { name, options } = field;
	const groupConfig = { localize, stacked: options?.stacked };
	const inputConfig = { name: `${index}.${name}`, value: value[name] };
	const group = field.toFormGroup(groupConfig, inputConfig);
	// The default table applies to everything, so it has no name and no conditions
	group.hidden = index === 0;
	return group;
}

export default class EstimationSettings extends BaseSettingsForm {
	static DEFAULT_OPTIONS = {
		id: `${MODULE_ID}-estimation-form`,
		actions: {
			addTable: EstimationSettings.#addTable,
			deleteTable: EstimationSettings.#deleteTable,
			changePrio: EstimationSettings.#changePrio,
			addEstimation: EstimationSettings.#addEstimation,
			deleteEstimation: EstimationSettings.#deleteEstimation,
			reset: EstimationSettings.#reset,
		},
		position: {
			width: 780,
			height: 680
		},
		form: {
			handler: EstimationSettings.#onSubmit
		},
		window: {
			icon: "fas fa-scale-balanced",
			title: "NHE.core.estimationSettings.title",
			resizable: true
		}
	};

	static PARTS = {
		tabs: { template: "templates/generic/tab-navigation.hbs" },
		form: { template: `modules/${MODULE_ID}/templates/estimation-settings.hbs` },
		...BaseSettingsForm.PARTS,
	};

	tabGroups = { main: "0" };

	/**
	 * The tables being edited. A copy of the setting until it's saved.
	 * @type {object[]}
	 */
	estimations = foundry.utils.deepClone(game.settings.get(MODULE_ID, SETTING));

	/* -------------------------------------------- */
	/*  Rendering                                   */
	/* -------------------------------------------- */

	#prepareTabs() {
		return this.estimations.map((data, index) => ({
			id: index,
			group: "main",
			label: index === 0 ? _loc("NHE.core.estimationSettings.default") : data.name,
			cssClass: this.tabGroups.main === String(index) ? "active" : "",
			data
		}));
	}

	async _prepareContext(options) {
		return {
			tabs: this.#prepareTabs(),
			verticalTabs: true,
			field: game.settings.settings.get(`${MODULE_ID}.${SETTING}`).type,
			widget: this.#estimationWidget.bind(this),
			buttons: this._getButtons(),
		};
	}

	#estimationWidget(field, _groupConfig, inputConfig) {
		const div = document.createElement("div");
		const { index, value } = inputConfig;
		const extraKeys = Object.keys(getManager().provider.extraEstimationFields ?? {});
		const { fields } = field.element;

		div.append(
			createInput(fields.name, inputConfig),
			this.#createEstimatesTable(index, value.estimates),
			...(index === 0 ? [] : [this.#createConditionsHint()]),
			...["actorTypes", ...extraKeys, "statusEffects", "ignoreColor"].map((id) => createInput(fields[id], inputConfig))
		);
		if (index !== 0) div.append(this.#createTableButtons(index));
		return div;
	}

	#createEstimatesTable(index, estimates) {
		const table = document.createElement("table");
		table.className = "estimation-types";
		table.insertRow().innerHTML = `
			<th>${_loc("NHE.core.estimationSettings.estimate")}</th>
			<th>%</th>
			<th class="color-cell">${_loc("NHE.core.estimationSettings.color")}</th>
			<th class="delete-cell"></th>
		`;

		// The color column is always there, so hidden colors aren't lost when saving
		const style = game.settings.get(MODULE_ID, "core.style");
		table.classList.toggle("no-colors", !hasOwnColors(style));
		const { colors } = calculateColors(style, this.estimations[0].estimates.length);

		// The inputs are numbered in the order in which they are shown, see #readForm
		estimates.sort((a, b) => a.value - b.value).forEach((estimate, i) => {
			const row = table.insertRow();
			row.insertCell().append(createTextInput({ name: `${index}.estimates.${i}.label`, value: estimate.label }));
			row.insertCell().append(
				createNumberInput({ name: `${index}.estimates.${i}.value`, value: estimate.value, min: 0, max: 100 })
			);
			const colorCell = row.insertCell();
			colorCell.className = "color-cell";
			const picker = foundry.applications.elements.HTMLColorPickerElement.create({
				name: `${index}.estimates.${i}.color`,
				value: estimate.color ?? "",
			});
			// Without a color of its own, the estimate has the one of the gradient
			picker.setAttribute("placeholder", colors[getStageColorIndex(i, estimates.length, colors.length)]);
			colorCell.append(picker);
			const deleteCell = row.insertCell();
			deleteCell.className = "delete-cell";
			// A table needs at least one estimate
			if (estimates.length > 1) {
				deleteCell.innerHTML = `
					<a class="delete-button" data-action="deleteEstimation" data-table="${index}" data-idx="${i}">
						<i class="fas fa-times" inert></i>
					</a>
				`;
			}
		});

		table.insertRow().innerHTML = `
			<td colspan="4" class="add-cell">
				<a data-action="addEstimation" data-table="${index}">
					<i class="fas fa-plus" inert></i>
					${_loc("NHE.core.estimationSettings.AddEstimate")}
				</a>
			</td>
		`;
		return table;
	}

	#createConditionsHint() {
		const hint = document.createElement("p");
		hint.className = "hint";
		hint.textContent = _loc("NHE.core.estimationSettings.conditionsHint");
		return hint;
	}

	#createTableButtons(idx) {
		const container = document.createElement("div");
		container.classList.add("flexrow", "estimation-buttons");

		const createButton = (icon, action, dataset = {}) => {
			const button = document.createElement("button");
			button.type = "button";
			button.innerHTML = `<i class="${icon}" inert></i>`;
			Object.assign(button.dataset, { action, idx, ...dataset });
			container.append(button);
			return button;
		};

		// If several tables apply, the last one wins, see Estimator#getTables
		createButton("fas fa-chevron-up", "changePrio", {
			prio: -1,
			tooltip: _loc("NHE.core.estimationSettings.prioDecrease")
		}).disabled = idx === 1;
		createButton("fas fa-trash", "deleteTable").append(_loc("NHE.core.estimationSettings.deleteTable"));
		createButton("fas fa-chevron-down", "changePrio", {
			prio: 1,
			tooltip: _loc("NHE.core.estimationSettings.prioIncrease")
		}).disabled = idx === this.estimations.length - 1;
		return container;
	}

	async _onRender(context, options) {
		await super._onRender(context, options);
		const anchor = document.createElement("a");
		anchor.dataset.action = "addTable";
		anchor.innerHTML = '<i class="fas fa-plus" inert></i>';
		const label = document.createElement("span");
		label.textContent = _loc("NHE.core.estimationSettings.addTable");
		anchor.append(label);
		this.element.querySelector(".sheet-tabs").append(anchor);
	}

	/* -------------------------------------------- */
	/*  Editing                                     */
	/* -------------------------------------------- */

	/** Take over everything entered so far, since rendering the window again replaces all inputs. */
	#readForm(formData = new foundry.applications.ux.FormDataExtended(this.element)) {
		const data = foundry.utils.expandObject(formData.object);
		this.estimations = this.estimations.map((estimation, index) => {
			const { estimates, ...args } = data[index] ?? {};
			if (!estimates) return estimation;
			return {
				...estimation,
				...args,
				estimates: Object.values(estimates).map(({ color, label, value }) => ({
					label: label ?? "",
					color: color && chroma.valid(color) ? chroma(color).hex("rgb") : "",
					value: Math.clamp(Number(value) || 0, 0, 100)
				}))
			};
		});
	}

	/** @this {EstimationSettings} */
	static async #onSubmit(event, form, formData) {
		this.#readForm(formData);
		for (const { estimates } of this.estimations) estimates.sort((a, b) => a.value - b.value);
		await this.saveSettings({ [SETTING]: this.estimations });
	}

	/** @this {EstimationSettings} */
	static #addTable() {
		this.#readForm();
		this.tabGroups.main = String(this.estimations.length);
		this.estimations.push({
			name: _loc("NHE.core.estimationSettings.newTable"),
			estimates: [
				{ label: _loc("NHE.core.estimates.worst"), value: 0 },
				{ label: _loc("NHE.core.estimates.best"), value: 100 },
			],
		});
		this.render();
	}

	/** @this {EstimationSettings} */
	static #deleteTable(event, target) {
		this.#readForm();
		const idx = Number(target.dataset.idx);
		this.estimations.splice(idx, 1);
		this.tabGroups.main = String(idx - 1);
		this.render();
	}

	/** @this {EstimationSettings} */
	static #changePrio(event, target) {
		this.#readForm();
		const idx = Number(target.dataset.idx);
		const newIdx = idx + Number(target.dataset.prio);
		const [estimation] = this.estimations.splice(idx, 1);
		this.estimations.splice(newIdx, 0, estimation);
		this.tabGroups.main = String(newIdx);
		this.render();
	}

	/** @this {EstimationSettings} */
	static #addEstimation(event, target) {
		this.#readForm();
		this.estimations[Number(target.dataset.table)].estimates.push({
			label: _loc("NHE.core.estimationSettings.newEstimate"),
			value: 100
		});
		this.render();
	}

	/** @this {EstimationSettings} */
	static #deleteEstimation(event, target) {
		this.#readForm();
		const { table, idx } = target.dataset;
		this.estimations[Number(table)].estimates.splice(Number(idx), 1);
		this.render();
	}

	/**
	 * Show the defaults. They are only saved with the Save button.
	 * @this {EstimationSettings}
	 */
	static #reset() {
		const { type } = game.settings.settings.get(`${MODULE_ID}.${SETTING}`);
		this.estimations = foundry.utils.deepClone(type.getInitialValue());
		this.tabGroups.main = "0";
		this.render();
	}
}
