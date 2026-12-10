// Copyright (c) 2026, Kenya Red Cross Society and contributors
// For license information, please see license.txt

frappe.ui.form.on("Learning Hub", {
    refresh(frm) {
        if (frm.is_new()) {
            return;
        }

        frappe.call({
            method:
                "onerc_knowledge_hub.onerc_knowledge_hub.doctype.learning_hub.learning_hub.increment_view_count",
            args: {
                docname: frm.doc.name,
            },
            callback: function (r) {
                if (!r.message) {
                    return;
                }

                // Written straight onto the document rather than through
                // set_value: the counter is already saved, and set_value would
                // leave the form sitting there marked Not Saved.
                frm.doc.views_count = r.message;
                frm.refresh_field("views_count");
            },
        });
    },
});

// posted_by is filled in by the controller's validate(), which resolves the
// Localisation Hub User for the session user. The form script used to do it too,
// against a doctype name and a fieldname that do not exist, so it only ever
// produced a failed call.
