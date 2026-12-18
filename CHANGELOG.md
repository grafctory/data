# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> [!NOTE]
> Packages published under the `@grafctory` scope from version 0.14.1; earlier versions were published under `@metreeca`.

## [Unreleased](https://github.com/grafctory/data/compare/v0.20.0...HEAD)

### Changed

- Every package declares npm 11.5.1 or later in `engines`, next to Node.js 22.22.0, matching the npm release the
  packages are built and published with

## [0.20.0](https://github.com/grafctory/data/compare/v0.19.0...v0.20.0) - 2026-12-17

### Changed

- **Breaking**: Upgrade `@grafctory/blue` to `^0.18.0`, `@grafctory/core` to `^0.16.0`, `@grafctory/flow` to `^0.15.0`,
  `@grafctory/gear` to `^0.8.0`, `@grafctory/http` to `^0.10.0`, `@grafctory/keep` to `^0.18.0`, `@grafctory/qest` to
  `^0.17.0`, `@grafctory/tape` to `^0.15.0`, `@grafctory/trio` to `^0.5.0` and `@grafctory/wire-sparql` to `^0.17.0`;
  projects using Blue, Core, Flow, Gear, HTTP, Keep, QEST, Tape, Trio or Wire alongside the packages of this repository
  raise their own dependencies to match, so that every package shares a single copy of each

## [0.19.0](https://github.com/grafctory/data/compare/v0.18.0...v0.19.0) - 2026-12-04

### Changed

- **Breaking**: Upgrade `@grafctory/blue` to `^0.17.0`, `@grafctory/core` to `^0.15.0`, `@grafctory/flow` to `^0.14.0`,
  `@grafctory/gear` to `^0.7.0`, `@grafctory/http` to `^0.9.0`, `@grafctory/keep` to `^0.17.0`, `@grafctory/qest` to
  `^0.16.0`, `@grafctory/tape` to `^0.14.0`, `@grafctory/trio` to `^0.4.0` and `@grafctory/wire-sparql` to `^0.16.0`;
  projects using Blue, Core, Flow, Gear, HTTP, Keep, QEST, Tape, Trio or Wire alongside the packages of this repository
  raise their own dependencies to match, so that every package shares a single copy of each
- **Breaking**: `@grafctory/data-store` `lookup()` applies the Keep 0.17 closed retrieval scope, as it states no scope
  of its own. A model may then ask only for the values a resource holds singly and the links it holds. A slice
  retrieving the items of a collection, or a model expanding nested resources, now fails the feed. Build the store
  connector bound to `createStore()` with a default `scope` stating the `limit` and `depth` the job needs, or `Infinity`
  to lift a bound altogether where the job trusts every model its own lookups state

## [0.18.0](https://github.com/grafctory/data/compare/v0.17.0...v0.18.0) - 2026-12-03

### Changed

- **Breaking**: Upgrade `@grafctory/http` to `^0.8.0`, `@grafctory/keep` to `^0.16.0` and `@grafctory/wire-sparql`
  to `^0.15.0`; projects using them alongside these packages raise their own ranges as well, so that each is shared as
  a single copy
- **Breaking**: `@grafctory/data-url` `fetch()` settles failures on the `@grafctory/http` `resolve()` and `reject()`
  middlewares. Failed exchanges reach middlewares as synthetic responses too, so `throttle()` retries transient
  failures without further setup. State `reject()` from `@grafctory/http/reject` first among the middlewares to keep
  successful responses only, in place of `success()`. The feed drops every request rejected with a problem. Any other
  rejection fails the feed, so an error thrown by a faulty middleware stops the run wherever it is stated

## [0.17.0](https://github.com/grafctory/data/compare/v0.16.1...v0.17.0) - 2026-12-02

### Changed

- **Breaking**: `@grafctory/data-url` `fetch()` now emits every response. An unsuccessful response is emitted as it
  stands. A malformed URL or a failed exchange yields a synthetic response stating the requested address, the kind of
  failure and its reason. Downstream stages can thus back off on a failing address or tell a missing resource from a
  temporary failure. Requests are logged as the middlewares leave them. Any middleware rejection fails the feed,
  problems included, except the one `success()` raises for an unsuccessful response. Layer `success()` from
  `@grafctory/http/success` anywhere among the middlewares to keep successful responses only, as before
- **Breaking**: `@grafctory/data-url` upgrades `@grafctory/http` to `^0.7.0`; projects using it raise their own
  `@grafctory/http` range to the same line, so that a single copy is shared

## [0.16.1](https://github.com/grafctory/data/compare/v0.16.0...v0.16.1) - 2026-11-27

### Changed

- Documentation-only release: the project overview now leads from its introduction straight into the install
  commands, with no change to the API, behaviour or dependency ranges of any published package

## [0.16.0](https://github.com/grafctory/data/compare/v0.15.0...v0.16.0) - 2026-11-27

### Changed

- **Breaking**: packages renamed from `@grafctory/pipe-*` to `@grafctory/data-*` (`@grafctory/data-url`,
  `@grafctory/data-store` and `@grafctory/data-sparql`), with the repository moving to `grafctory/data`; projects
  replace the dependency and update their imports, which keep the same members

## [0.15.0](https://github.com/grafctory/data/compare/v0.14.1...v0.15.0) - 2026-11-26

### Changed

- **Breaking**: `@grafctory/pipe-store` upgrades `@grafctory/blue` to `^0.16.0` and `@grafctory/keep` to `^0.15.0`,
  whose shapes, models and drafts its tasks take and return; projects using it raise their own `@grafctory/blue` and
  `@grafctory/keep` ranges to the same lines, so that each is shared as a single copy. Required localised members
  stated as `{}` or `{ en: [] }` now fail validation: submit text under at least one language tag, or declare the
  member `optional()` in the shape where an empty value is legitimate
- READMEs introduce the packages as part of the Grafctory framework, and bug reports by email go to `info@grafctory.dev`

## [0.14.1](https://github.com/grafctory/data/compare/v0.14.0...v0.14.1) - 2026-11-24

### Changed

- Maintenance release with no change to the published API or behaviour

## [0.14.0](https://github.com/grafctory/data/compare/v0.13.0...v0.14.0) - 2026-11-19

### Changed

- **Breaking**: Upgrade `@metreeca/blue` to `^0.15.0`, `@metreeca/keep` to `^0.14.0` and `@metreeca/qest` to `^0.15.0`;
  projects using them alongside these packages raise their own ranges as well, so that each is shared as a single copy

## [0.13.0](https://github.com/grafctory/data/compare/v0.12.0...v0.13.0) - 2026-11-19

### Changed

- **Breaking**: Upgrade `@metreeca/gear` to `^0.6.0`; projects using it alongside these packages raise their own range
  to match as well, so that the executor they start and the services the tasks resolve come from a single copy

- **Breaking**: `@metreeca/pipe-sparql`, `@metreeca/pipe-store` and `@metreeca/pipe-url` take `@metreeca/gear` as a
  peer dependency, so that an app installs a single copy of it and every task resolves the services bound to the
  execution the app starts; apps declare `@metreeca/gear` among their own dependencies to run the executor

## [0.12.0](https://github.com/grafctory/data/compare/v0.11.1...v0.12.0) - 2026-11-17

### Changed

- **Breaking**: Upgrade `@metreeca/blue` to `^0.14.0`, `@metreeca/core` to `^0.14.0`, `@metreeca/flow` to `^0.13.0`,
  `@metreeca/gear` to `^0.5.0`, `@metreeca/http` to `^0.6.0`, `@metreeca/keep` to `^0.13.0`, `@metreeca/qest` to
  `^0.14.0`, `@metreeca/tape` to `^0.13.0`, `@metreeca/trio` to `^0.3.0` and `@metreeca/wire-sparql` to `^0.13.0`;
  projects using them alongside these packages raise their own ranges as well, so that each is shared as a single copy
- **Breaking**: `@metreeca/pipe-url` `fetch()` no longer rejects when an exchange fails without a response, such as on
  a timeout or a refused connection: the failure is logged and the request dropped, as an unsuccessful status already
  was, so the feed runs to completion; jobs that relied on the rejection to stop check the log for failed exchanges

### Security

- Upgrade the `vite`, `vitest` and `markdown-it` development dependencies to `8.3.5`, `4.1.12` and `14.3.3`
  respectively (GHSA-587h-7wmj-h5pm, GHSA-698v-4r3x-3vcv, GHSA-r825-w8mm-5pxw, GHSA-vfpm-58rq-9qcg,
  GHSA-rq7h-c2jc-7f22, GHSA-9jrq-w75r-8gcw, GHSA-qxg6-89mg-rqv8, GHSA-xp26-3454-mjgp, GHSA-gfr2-rv44-r23c,
  GHSA-r7fv-28h4-cvq7, GHSA-vfgh-jcmw-g37q); the published packages are unaffected

## [0.11.1](https://github.com/grafctory/data/compare/v0.11.0...v0.11.1) - 2026-10-20

### Fixed

- Publish `@metreeca/pipe-url` with the `0.11.0` content, which the registry refused under that version

## [0.11.0](https://github.com/grafctory/data/compare/v0.10.1...v0.11.0) - 2026-10-20

### Added

- `@metreeca/pipe-sparql` package with `select`, `construct`, `update` and `upload` steps for SPARQL endpoints
- `@metreeca/pipe-store` package with `lookup`, `retire` and `settle` steps for `@metreeca/keep` stores

### Changed

- Upgrade `@metreeca/core` to `^0.13.0`
- Upgrade `@metreeca/flow` to `^0.12.0`
- Upgrade `@metreeca/gear` to `^0.4.0`
- Upgrade `@metreeca/http` to `^0.5.0`
- Upgrade `@metreeca/tape` to `^0.12.0`

## [0.10.1](https://github.com/grafctory/data/compare/v0.10.0...v0.10.1) - 2026-10-14

### Changed

- Upgrade `@metreeca/core` to `^0.12.1`
- Upgrade `@metreeca/flow` to `^0.11.1`
- Upgrade `@metreeca/gear` to `^0.3.1`
- Upgrade `@metreeca/http` to `^0.4.1`
- Upgrade `@metreeca/tape` to `^0.11.1`

## [0.10.0](https://github.com/grafctory/data/releases/tag/v0.10.0) - 2026-10-01

Initial release of the source family task packages, running under the `@metreeca/gear` job executor.

- `@metreeca/pipe-url` — URL processing tasks, formerly `@metreeca/gear-url`
