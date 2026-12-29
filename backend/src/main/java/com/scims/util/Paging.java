package com.scims.util;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

/** Clamps client-supplied paging so a request can never ask for unbounded pages or negative offsets. */
public final class Paging {
    private Paging() {}
    public static final int DEFAULT_SIZE = 10;
    public static final int MAX_SIZE = 100;

    public static int page(int page) { return Math.max(page, 0); }
    public static int size(int size) { return size < 1 ? DEFAULT_SIZE : Math.min(size, MAX_SIZE); }

    public static PageRequest of(int page, int size, Sort sort) { return PageRequest.of(page(page), size(size), sort); }
    public static PageRequest of(int page, int size) { return PageRequest.of(page(page), size(size)); }
}
