# Draco installation and rollback

These are operator instructions for an approved maintenance window. Test on a matching Debian 13 staging system first. No service restart is expected for static assets.

1. Obtain the review bundle from the verified review commit. Extract it, enter that directory and verify the manifest against the trusted commit. This is a locally rebuilt, unsigned package. Confirm Debian 13, the exact installed version, working console access and clean package state. Inspect local changes, including nginx configuration. Back them up before proceeding. Stop on mismatches or broken dependencies.

```bash
set -e
sha256sum -c SHA256SUMS
pkg=grommunio-admin-web
version=6.0.0.34.cf317d5e-1+251.1
official="${pkg}_${version}_all.deb"
custom="${pkg}_${version}+draco1_all.deb"
test "$(dpkg-query -W -f='${Version}' "$pkg")" = "$version"
dpkg-query -W -f='${Status}\n' "$pkg"
sudo dpkg --audit
sudo dpkg -V "$pkg"
sudo apt-get check
sudo nginx -t
```

2. Secure the original rollback file before installing. Use a trusted cached copy or the URL below if still available. Never overwrite the only backup. The official repository may rotate packages. Verify the original hash and retain it offline.

```bash
test -f "$official" || curl -fSL "https://download.grommunio.com/community/Debian_13/pool/main/g/grommunio-admin-web/$official" -o "$official"
echo "442bd0289a9c1fc94238feeb9266592f0ec855bac1969e2dea91e3cf16f5480d  $official" | sha256sum -c -
dpkg-deb -I "$custom"
sudo apt-get -s install "./$custom"
```

3. Proceed only if the simulation changes just Admin Web. The official debconf config contains a bare dot command and fails standalone with exit 2. The script is preserved. Direct dpkg installation avoids the optional APT preconfiguration step. Use no force options. Keep an independent administrative session open.

```bash
sudo dpkg -i "./$custom"
test "$(dpkg-query -W -f='${Version}' "$pkg")" = "$version+draco1"
sudo dpkg -V "$pkg"
sudo apt-get check
sudo nginx -t
```

4. Hard reload Admin Web so the new HTML and hashed chunks are loaded together. Verify sign-in, user details, network responses and browser console. Use synthetic addresses only. Confirm a mixed Canadian street sends only the physical lines, box-only streets cause no lookup, ordinary and foreign addresses are unchanged and the address field retains its original contents. Check the network request rather than assuming a particular external search result. Follow local privacy rules. The upstream public Nominatim endpoint should receive no personal or confidential information.

5. To roll back, restore the original package with the same verified file. Recheck version and integrity, reload the browser and repeat the smoke tests. A downgrade warning is expected. Avoid purging the package.

```bash
echo "442bd0289a9c1fc94238feeb9266592f0ec855bac1969e2dea91e3cf16f5480d  $official" | sha256sum -c -
sudo dpkg -i "./$official"
test "$(dpkg-query -W -f='${Version}' "$pkg")" = "$version"
sudo dpkg -V "$pkg"
sudo apt-get check
sudo nginx -t
```

A newer upstream version can replace this build. Reassess the patch at the next upgrade. The application displays its original base version. Use dpkg-query to identify the Draco revision.
