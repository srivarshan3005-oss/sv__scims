package com.scims.util;

/** Detects real image type from leading bytes so a renamed file cannot masquerade as an image. */
public final class ImageSniffer {
    private ImageSniffer() {}
    /** @return "image/jpeg", "image/png", "image/gif", "image/webp" or null if not a supported image. */
    public static String detect(byte[] h) {
        if (h == null || h.length < 12) return null;
        if ((h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF) return "image/jpeg";
        if ((h[0] & 0xFF) == 0x89 && h[1] == 'P' && h[2] == 'N' && h[3] == 'G') return "image/png";
        if (h[0] == 'G' && h[1] == 'I' && h[2] == 'F' && h[3] == '8') return "image/gif";
        if (h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F' && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') return "image/webp";
        return null;
    }
    public static String extensionFor(String mime) {
        switch (mime) { case "image/png": return "png"; case "image/gif": return "gif"; case "image/webp": return "webp"; default: return "jpg"; }
    }
}
