# DriveMedia — MGU Store Staging Installation

**Status:** staging instructions; do not treat this scaffold as a production release.

## 1. Current release state

The branch contains a native MGU app scaffold, settings manifest, provider route registry and vehicle-state safety logic. It does not yet include a functioning video decoder/player or provider sessions. Installing it at this stage is useful only as a controlled RHMI shell and capability test on the target vehicle.

## 2. Before adding the source

Confirm on the car:
- Exact iDrive/MGU software version and head-unit variant.
- MGU Store and updater versions.
- mgu-deploy version and whether SDK injection is supported.
- mgu-python availability for Python-based source builds.
- Whether a compatible rendering service is installed; DriveMedia does not install or activate a cluster renderer yet.

The repository build manifest uses the MGU Store's Python build and SDK injection fields. The MGU Store changelog documents build.sdk from Store/updater 0.5.2 and mgu-deploy 0.3.2 or newer. The exact installed versions must be checked before attempting a build.

## 3. Add the staging branch as a source

After confirming the versions:
1. Open MGU Store settings and add a GitHub repository source.
2. Repository: ShamilovM/BMW-MGU-Apps.
3. Select branch: feature/drivemedia-runtime-foundation.
4. Complete GitHub authorization if the repository is private.
5. Refresh sources and check whether DriveMedia appears as an ID7 app.
6. Review the build requirements and any dependency prompt before installing.

Do not install while the vehicle is moving. Keep the vehicle parked and on stable power during installation/restart. Follow the MGU Store's own backup/rollback prompts and do not interrupt a package install.

## 4. Expected staging test

If the app appears and builds successfully, the first test is limited to:
- DriveMedia tile appears in the MGU app launcher.
- Main menu and generated Settings screen open and close.
- Settings persist after app restart.
- Provider tiles show the current unverified status rather than pretending to play.
- Vehicle-state screen reports speed/selector freshness, or explicitly reports that the signals are unavailable.
- No driver-visible video renderer is activated by this scaffold.

Record the exact error text and the head-unit firmware version if any test fails. Do not retry repeated installs against an unknown package/runtime error.

## 5. Production release gate

Do not label the app production-ready until:
- The package builds reproducibly against the target OAP SDK/runtime.
- The app starts, sleeps, resumes and shuts down without restarting the head unit.
- Vehicle signal identifiers, enum values, speed scale and stale timeout are validated on this exact car.
- A supported media renderer/decoder is identified and licensed.
- Each provider has a recorded on-car result for its official integration route.
- Cluster/driver-visible rendering is verified against the parked-only safety gate, display priority and OEM restrictions.
- Rollback and recovery instructions are tested.