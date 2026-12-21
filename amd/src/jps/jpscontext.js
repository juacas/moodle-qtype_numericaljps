// This file is part of Moodle - https://moodle.org/.
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * JPScript editor and plot support.
 *
 * @module     qtype_numericaljps/jps/jpscontext
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/**
 * JPScript Context - manages input/output structures and serialization.
 * Mirrors the PHP jpscontext class for consistency across server/client.
 */
define(['qtype_numericaljps/jps/attachmentCollection'], (Attachments) => {
    'use strict';

    // Named collections can arrive as [] when an older server encodes an empty map.
    const namedMap = (value) =>
        value && typeof value === 'object' ? (Array.isArray(value) ? Object.assign({}, value) : value) : {};

    /**
     * JPScript Context class.
     * Represents a complete JPScript execution context with script, variables, and outputs.
     */
    class jpscontext {
        constructor(data = {}) {
            this.ctx_id = data.ctx_id ?? null;
            this.uuid = data.uuid ?? null;
            this.name = data.name ?? '';
            this.description = data.description ?? '';
            this.context_version = data.context_version ?? 1;
            this.last_run = data.last_run ?? null;
            this.script = data.script ?? '';
            this.input_vars = namedMap(data.input_vars);
            this.files = Attachments.normalize(data.files);
            this.plots = namedMap(data.plots);
            this.output_vars = data.output_vars ?? {};
            this.output_console = data.output_console ?? [];
            this.output_plots = data.output_plots ?? [];
            this.runtimeinfo = data.runtimeinfo ?? {};
            // Derived from the script by the server for the Mathplot editor. This stays
            // transient and is intentionally omitted from toObject()/saved contexts.
            this.available_plot_functions = data.available_plot_functions ?? [];
            this.plot_function_definitions = data.plot_function_definitions ?? {};
        }

        /**
         * Create jpscontext from JSON string.
         * @param {string} jsonStr
         * @returns {jpscontext}
         */
        static fromJSON(jsonStr) {
            try {
                const data = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
                return new jpscontext(data);
            } catch (e) {
                window.console.warn('Invalid JSON for jpscontext: ' + e.message);
                return new jpscontext();
            }
        }

        /**
         * Create jpscontext from plain object.
         * @param {object} obj
         * @returns {jpscontext}
         */
        static fromObject(obj) {
            return new jpscontext(obj);
        }

        /**
         * Serialize to JSON string.
         * @returns {string}
         */
        toJSON() {
            return JSON.stringify(this.toObject());
        }

        /**
         * Convert to plain object (for transmission/storage).
         * @returns {object}
         */
        toObject() {
            return {
                ctx_id: this.ctx_id,
                name: this.name,
                description: this.description,
                uuid: this.uuid,
                context_version: this.context_version,
                last_run: this.last_run,
                script: this.script,
                input_vars: this.input_vars,
                files: this.files,
                plots: this.plots,
                output_vars: this.output_vars,
                output_console: this.output_console,
                output_plots: this.output_plots,
                runtimeinfo: this.runtimeinfo
            };
        }

        /**
         * Deep copy of this context.
         * @returns {jpscontext}
         */
        clone() {
            const copy = new jpscontext(JSON.parse(JSON.stringify(this.toObject())));
            copy.available_plot_functions = [...this.available_plot_functions];
            copy.plot_function_definitions = JSON.parse(JSON.stringify(this.plot_function_definitions));
            return copy;
        }

        /**
         * Merge another context into this one (shallow override).
         * @param {jpscontext|object} other
         * @returns {jpscontext} this (for chaining)
         */
        merge(other) {
            if (other instanceof jpscontext) {
                other = other.toObject();
            }
            Object.assign(this, other);
            ['input_vars', 'plots'].forEach((key) => {
                if (Object.prototype.hasOwnProperty.call(other, key)) {
                    this[key] = namedMap(other[key]);
                }
            });
            if (Object.prototype.hasOwnProperty.call(other, 'files')) {
                this.files = Attachments.normalize(other.files);
            }
            return this;
        }

        /**
         * Check if context has been modified since last save.
         * @param {jpscontext|object} other - The baseline to compare against.
         * @returns {boolean}
         */
        isDifferentFrom(other) {
            if (!other) {
                return true;
            }
            const otherObj = other instanceof jpscontext ? other.toObject() : other;
            const thisStr = JSON.stringify(this.toObject());
            const otherStr = JSON.stringify(otherObj);
            return thisStr !== otherStr;
        }

        /**
         * Reset output-related fields (preserve script and inputs).
         * @returns {jpscontext} this
         */
        clearOutputs() {
            this.output_vars = {};
            this.output_console = [];
            this.output_plots = [];
            this.last_run = null;
            return this;
        }

        /**
         * Validate script is non-empty.
         * @returns {boolean}
         */
        isValid() {
            return typeof this.script === 'string' && this.script.trim().length > 0;
        }

        /**
         * Get a summary string for logging/UI.
         * @returns {string}
         */
        toString() {
            const lines = [
                `[jpscontext id=${this.ctx_id} v${this.context_version} uuid=${this.uuid} ]`,
                `name: "${this.name}"`,
                `script length: ${(this.script || '').length} chars`,
                `input vars: ${Object.keys(this.input_vars).length}`,
                `output vars: ${Object.keys(this.output_vars).length}`
            ];
            return lines.join(' | ');
        }
    }

    return jpscontext;
});
