# Third-party notices

## MGU App Kit

DriveMedia's MGU packaging process downloads the following pinned upstream toolkit at build time:

- Project: [DSOGH/apps](https://github.com/DSOGH/apps)
- Pinned commit: `5e7ea82ed14a84c12ac3d8a0c6af7ffc577b4f50`
- License: MIT
- Purpose: generate the BMW OAP/RHMI app package and include the runtime support files required by the app.

The toolkit is not copied wholesale into this repository. The build script downloads only the `kit/` tree from the pinned commit.

The BMW `oap-sdk` is proprietary BMW software. It is not included in this repository and must be extracted locally from the owner's own head unit. Do not commit it, publish it, or distribute it.
