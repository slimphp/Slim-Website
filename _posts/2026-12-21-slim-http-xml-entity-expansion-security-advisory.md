---
title: "Security Advisory: XML entity expansion denial of service in Slim-Http"
description: A small XML request body can make Slim-Http use large amounts of CPU and memory when the application reads it. Please update to Slim-Http 1.4.1 or 1.3.1 to resolve this issue.
layout: post
---

A security issue has recently been reported in Slim-Http's XML request body parsing that lets a small request use large amounts of CPU and memory. It is the same issue as [GHSA-jjw6-p6v3-7mc7](/2026/12/19/slim-xml-entity-expansion-security-advisory.html) in Slim. Upgrading Slim to 4.16.2 does not fix it for applications that have Slim-Http installed.

### Impact

`Slim\Http\ServerRequest` parses `application/xml`, `text/xml` and `+xml` request bodies with `simplexml_load_string()`, which accepts a DOCTYPE that declares entities. A request body can declare one large entity and reference it many times. libxml keeps the references unexpanded, so parsing is fast. When the application reads the parsed body, for example with `(string) $body->field` or `json_encode($body)`, libxml expands every reference in memory.

libxml allocates the expanded text outside PHP's `memory_limit`, so the limit doesn't bound the cost. In testing with libxml 2.9.14, a 100 KB request body expanded to 95 MB, with a peak of 215 MB of memory. Repeated requests well below common body size limits can exhaust a server's workers or memory.

When Slim-Http is installed, Slim 4 wraps every request in `Slim\Http\ServerRequest`. `$request->getParsedBody()` then uses Slim-Http's parser, even if the application never adds `BodyParsingMiddleware`. If the application does use the `BodyParsingMiddleware` from Slim 4.16.2, the middleware rejects the body, but Slim-Http parses it again when the application reads it.

Your application is affected if all of these are true:

* It uses `Slim\Http\ServerRequest`. Slim 4 does this automatically when Slim-Http is installed. Applications can also create it with `DecoratedServerRequestFactory`.
* It reads, casts or serializes the parsed body of an XML request. A client chooses the `Content-Type`, so an application that only expects JSON is also affected if it serializes `getParsedBody()` without checking its type, for example when logging requests.
* PHP uses libxml older than 2.13. libxml 2.13 rejects these documents when parsing them. The official Debian-based `php` Docker images currently use libxml 2.9.14.

Severity: High, CVSS 7.5 (`CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H`)


## Affected versions

* Slim-Http: all versions up to and including 1.4.0.

### Patches

The issue is fixed in Slim-Http [1.4.1](https://github.com/slimphp/Slim-Http/releases/tag/1.4.1) and [1.3.1](https://github.com/slimphp/Slim-Http/releases/tag/1.3.1). Slim-Http 1.4 needs PHP 8.0, and 1.3.1 is for applications that still run on PHP 7.4.

The XML parser now returns `null` for any document whose DOCTYPE declares entities. Documents without a DOCTYPE, and documents whose DOCTYPE declares no entities (such as `<!DOCTYPE html>` or one that only references an external DTD), parse as before.

Parsing XML bodies now needs the `dom` extension. Without it, parsing an XML body throws an `Error`. Most PHP builds and the official Docker images include `dom`, but some distributions package it separately, such as `php84-dom` on Alpine.

### Workarounds

If you can't upgrade yet, either of these removes the problem:

1. Upgrade libxml to 2.13 or later.
2. On Slim 4, if your application doesn't use Slim-Http's helper methods on the request, call `ServerRequestCreatorFactory::setSlimHttpDecoratorsAutomaticDetection(false)` before `$app->run()`, so that requests are not wrapped in `Slim\Http\ServerRequest`. Also upgrade Slim to 4.16.2.

Registering your own XML parser with `registerMediaTypeParser()` doesn't reliably work. Every `with*()` method returns a new request with the default parsers, so a parser registered in middleware is lost at the next call such as `withAttribute()`.

### Acknowledgments

We are grateful to and thank Jeremy Coates for reporting this issue.


## Further information

* [GHSA-534x-9xff-68cf advisory on GitHub](https://github.com/slimphp/Slim-Http/security/advisories/GHSA-534x-9xff-68cf)
