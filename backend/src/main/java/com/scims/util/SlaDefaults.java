package com.scims.util;

public final class SlaDefaults {
    private SlaDefaults() {}
    /** Built-in resolution hours when no policy row matches. */
    public static int hours(String priority) {
        if (priority == null) return 168;
        switch (priority) { case "URGENT": return 24; case "HIGH": return 72; case "LOW": return 336; default: return 168; }
    }
}
