package com.scims.util;

import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/** Transparent, rule-based similarity used for duplicate-complaint detection. */
public final class TextSimilarity {
    private TextSimilarity() {}
    private static final Set<String> STOP = Set.of("the","a","an","and","or","of","in","on","at","near","to","is","are","for","with","road","street");

    public static Set<String> tokens(String text) {
        Set<String> out = new HashSet<>();
        if (text == null) return out;
        for (String t : text.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")) {
            if (t.length() > 1 && !STOP.contains(t)) out.add(t);
        }
        return out;
    }

    public static double jaccard(Set<String> a, Set<String> b) {
        if (a.isEmpty() || b.isEmpty()) return 0;
        Set<String> inter = new HashSet<>(a); inter.retainAll(b);
        Set<String> union = new HashSet<>(a); union.addAll(b);
        return (double) inter.size() / union.size();
    }

    public static double haversineMeters(double lat1, double lon1, double lat2, double lon2) {
        double r = 6371000.0;
        double p1 = Math.toRadians(lat1), p2 = Math.toRadians(lat2);
        double dp = Math.toRadians(lat2 - lat1), dl = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
        return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    /**
     * Score in [0,1]. Text overlap of title+location; boosted when GPS points are close.
     * Callers must already have restricted candidates to the same category and a recent window.
     */
    public static double score(String titleA, String locA, Double latA, Double lonA,
                               String titleB, String locB, Double latB, Double lonB) {
        double text = jaccard(tokens(titleA + " " + locA), tokens(titleB + " " + locB));
        if (latA == null || lonA == null || latB == null || lonB == null) return text;
        double d = haversineMeters(latA, lonA, latB, lonB);
        double geo = d <= 30 ? 1.0 : d <= 100 ? 0.8 : d <= 250 ? 0.5 : 0.0;
        return Math.max(text, geo * 0.7 + text * 0.3);
    }
}
