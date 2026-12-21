---
title: "Security Advisory: XML default attribute expansion denial of service in Slim and Slim-Http"
description: A small XML request body can make Slim or Slim-Http use a large amount of memory while parsing it. Please update to Slim 4.16.3 or 3.13.5, and Slim-Http 1.4.2 or 1.3.2, to resolve this issue.
layout: post
---

A security issue has recently been reported in the XML request body parsing of Slim and Slim-Http that lets a small request use a large amount of memory. The fixes for the [earlier Slim](/2026/12/19/slim-xml-entity-expansion-security-advisory.html) and [Slim-Http](/2026/12/21/slim-http-xml-entity-expansion-security-advisory.html) advisories don't prevent it.

### Impact

Slim and Slim-Http parse `application/xml`, `text/xml` and `+xml` request bodies with libxml. A DOCTYPE can use `<!ATTLIST>` to give an element a default namespace, and libxml before 2.13 copies that value onto every matching element while it parses the body. A request body that sets a long default value and then repeats a short element thousands of times costs the sender a few bytes per element, and the server the full length of the value for each one.

In testing with libxml 2.9.14 and a `memory_limit` of 32M, a 39 KB request body used 97 MB of memory. Repeated requests well below common body size limits can exhaust a server's workers or memory.

The memory is used while the body is parsed, so the application doesn't need to read the parsed body. Your application is affected if PHP uses libxml older than 2.13 and any of these is true:

* It is a Slim 3 application. For every POST request, routing reads `_METHOD` from the parsed body, so a POST with an XML body to any URL parses it.
* It is a Slim 4 application that uses `BodyParsingMiddleware`, usually added with `$app->addBodyParsingMiddleware()`.
* It uses Slim-Http's `Slim\Http\ServerRequest`, and something calls `$request->getParsedBody()` on an XML request. Any application can wrap its PSR-7 requests in `ServerRequest` with `DecoratedServerRequestFactory`, and Slim 4 does it automatically when Slim-Http is installed. In a Slim 4 application, `BodyParsingMiddleware` calls `getParsedBody()` on every request, and `MethodOverrideMiddleware` calls it on every POST request.

As a client chooses the `Content-Type`, an application that only expects JSON is also affected.

Severity: High, CVSS 7.5 (`CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H`)


## Affected versions

* Slim 4: all versions from 4.2.0 to 4.16.2 inclusive.
* Slim 3: all versions from 3.0.0 to 3.13.4 inclusive.
* Slim-Http: all versions up to and including 1.4.1.

### Patches

The issue is fixed in Slim [4.16.3](https://github.com/slimphp/Slim/releases/tag/4.16.3) and [3.13.5](https://github.com/slimphp/Slim/releases/tag/3.13.5), and in Slim-Http [1.4.2](https://github.com/slimphp/Slim-Http/releases/tag/1.4.2) and [1.3.2](https://github.com/slimphp/Slim-Http/releases/tag/1.3.2). Slim-Http 1.4 needs PHP 8.0, and 1.3.2 is for applications that still run on PHP 7.4. If your Slim 4 application has Slim-Http installed, upgrade both.

The XML parser now checks the request body before parsing it, and returns `null` when:

* the body has a DOCTYPE and contains `<!ENTITY` or `<!ATTLIST` anywhere, including in a comment or CDATA section; or
* the body is in an encoding that could hide those declarations. It must start with `<` after any byte order mark and leading whitespace. If it has an XML declaration, the encoding must be one of UTF-8, UTF-16, US-ASCII, ISO-8859-*, windows-874, windows-932, windows-936, windows-949, windows-950, windows-1250 to windows-1258, KOI8-R, KOI8-U, Shift_JIS, EUC-JP, EUC-KR, GB2312, GBK, GB18030 or Big5.

Documents without a DOCTYPE, `<!DOCTYPE html>`, a DOCTYPE that only references an external DTD, and a DOCTYPE with only `<!ELEMENT>` declarations parse as before.

### Workarounds

If you can't upgrade yet, any of these removes the problem:

1. Upgrade libxml to 2.13 or later.
2. If your application doesn't accept XML, reject XML content types at the web server or reverse proxy, before the request reaches PHP.
3. If your application doesn't accept XML and doesn't use Slim-Http, replace the XML parsers with ones that return `null`, for both `application/xml` and `text/xml`. The `application/xml` parser also handles every `+xml` media type.
    * On Slim 4, pass the parsers to `$app->addBodyParsingMiddleware()`.
    * On Slim 3, extend the container's `request` service so that it calls `$request->registerMediaTypeParser()` before returning the request.
4. If your Slim 4 application has Slim-Http installed but doesn't use its helper methods on the request, call `ServerRequestCreatorFactory::setSlimHttpDecoratorsAutomaticDetection(false)` before `$app->run()`, so that requests are not wrapped in `Slim\Http\ServerRequest`. Also upgrade Slim to 4.16.3.

### Acknowledgments

We are grateful to and thank Jeremy Coates for reporting this issue.


## Further information

* [GHSA-h797-3cr3-pc3x advisory on GitHub](https://github.com/slimphp/Slim/security/advisories/GHSA-h797-3cr3-pc3x) (Slim)
* [GHSA-8rhc-fwp7-r7pw advisory on GitHub](https://github.com/slimphp/Slim-Http/security/advisories/GHSA-8rhc-fwp7-r7pw) (Slim-Http)
