package com.scims.util;

public final class CsvUtil {
    private CsvUtil() {}
    /** RFC-4180 quoting plus neutralisation of spreadsheet formula injection (=, +, -, @, tab, CR). */
    public static String cell(Object value) {
        if (value == null) return "";
        String s = String.valueOf(value);
        if (!s.isEmpty() && "=+-@\t\r".indexOf(s.charAt(0)) >= 0) s = "'" + s;
        if (s.contains(",") || s.contains("\"") || s.contains("\n") || s.contains("\r")) {
            s = "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }
    public static String row(Object... cells) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < cells.length; i++) { if (i > 0) sb.append(','); sb.append(cell(cells[i])); }
        return sb.append("\r\n").toString();
    }
}
