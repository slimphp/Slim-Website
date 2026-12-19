---
title: "Security Advisory: XML entity expansion denial of service in XML request body parsing"
description: A small XML request body can make Slim use large amounts of CPU and memory when the application reads it. Please update to Slim 4.16.2 or 3.13.3 to resolve this issue.
layout: post
---

A security issue has recently been reported in Slim's XML request body parsing that lets a small request use large amounts of CPU and memory.

### Impact

Slim parses `application/xml`, `text/xml` and `+xml` request bodies with `simplexml_load_string()`, which accepts a DOCTYPE that declares entities. A request body can declare one large entity and reference it many times. libxml keeps the references unexpanded, so parsing is fast. When the application reads the parsed body, for example with `(string) $body->field` or `json_encode($body)`, libxml expands every reference in memory.

libxml allocates the expanded text outside PHP's `memory_limit`, so the limit doesn't bound the cost. In our tests with libxml 2.9.14, a 106 KB request body expanded to 200 MB and used several seconds of CPU. Repeated requests well below common body size limits can exhaust a server's workers or memory.

Your application is affected if all of these are true:

* It parses request bodies with Slim. On Slim 4 this means it uses `BodyParsingMiddleware`, usually added with `$app->addBodyParsingMiddleware()`. On Slim 3 it is built into `Request::getParsedBody()`.
* It reads, casts or serializes the parsed body of an XML request. A client chooses the `Content-Type`, so an application that only expects JSON is also affected if it serializes `getParsedBody()` without checking its type, for example when logging requests.
* PHP uses libxml older than 2.13. libxml 2.13 rejects these documents when parsing them. The official Debian-based `php` Docker images currently use libxml 2.9.14.

Severity: High, CVSS 7.5 (`CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H`)


## Affected versions

* Slim 4: all versions from 4.2.0 to 4.16.1 inclusive.
* Slim 3: all versions from 3.0.0 to 3.13.2 inclusive.

### Patches

The issue is fixed in Slim [4.16.2](https://github.com/slimphp/Slim/releases/tag/4.16.2) and [3.13.3](https://github.com/slimphp/Slim/releases/tag/3.13.3).

The XML parser now returns `null` for any document whose DOCTYPE declares entities. Documents without a DOCTYPE, and documents whose DOCTYPE declares no entities (such as `<!DOCTYPE html>` or one that only references an external DTD), parse as before.

Parsing XML bodies now needs the `dom` extension. Without it, parsing an XML body throws an `Error`. Most PHP builds and the official Docker images include `dom`, but some distributions package it separately, such as `php84-dom` on Alpine.

### Workarounds

If you can't upgrade yet, either of these removes the problem:

1. Upgrade libxml to 2.13 or later.
2. Register your own XML parser that rejects documents declaring entities, for both `application/xml` and `text/xml`. The `application/xml` parser also handles every `+xml` media type.
    * On Slim 4, pass the parsers to `$app->addBodyParsingMiddleware()`.
    * On Slim 3, extend the container's `request` service so that it calls `$request->registerMediaTypeParser()` before returning the request.

### Acknowledgments

We are grateful to and thank F1Security Team HLML ([@HLMLSAMDO](https://github.com/HLMLSAMDO)) for reporting this issue.


## Further information

* [GHSA-jjw6-p6v3-7mc7 advisory on GitHub](https://github.com/slimphp/Slim/security/advisories/GHSA-jjw6-p6v3-7mc7)
