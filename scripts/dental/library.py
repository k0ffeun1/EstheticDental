"""Build original teaching shapes. All dimensions are design parameters in mm."""
from pathlib import Path
import numpy as np
import trimesh
from surface import finish

DEST = Path(__file__).resolve().parents[2] / "apps/web/public/models/original"
# Width, depth, crown height, root length, root bend and cusp pattern.
profiles = {
    11: (8.5, 7.0, 10.5, 13.0, .66, "incisor"),
    12: (6.6, 6.1, 9.1, 13.3, 1.50, "lateral"),
    13: (7.5, 8.0, 10.1, 16.8, .97, "canine"),
    14: (7.1, 9.1, 8.5, 13.3, .61, "bicuspid"),
    15: (6.8, 8.8, 8.1, 14.0, .85, "bicuspid"),
    # 16 has its own detailed sculpt in molar.py.
    17: (9.5, 11.1, 7.1, 12.2, 1.54, "rhomboid"),
    18: (9.0, 10.4, 6.7, 10.6, 1.75, "heart"),
    31: (5.4, 6.0, 9.0, 12.6, .28, "incisor"),
    32: (5.9, 6.4, 9.5, 13.1, .73, "lateral"),
    33: (6.9, 7.6, 10.8, 15.8, .62, "canine"),
    34: (7.0, 7.8, 8.5, 13.9, .92, "bicuspid"),
    35: (7.2, 8.2, 8.1, 14.1, .82, "tricuspid"),
    36: (11.2, 10.4, 7.6, 13.7, .69, "five"),
    37: (10.4, 10.1, 7.1, 13.0, 1.04, "four"),
    38: (9.8, 9.6, 6.9, 11.2, 1.63, "wisdom"),
}

step = .17
start = np.array([-8,-8,-12])
x,y,z = [a.astype("f") for a in np.ogrid[-8:8:step,-8:8:step,-12:19:step]]


def blend(a,b,k):
    return np.minimum(a,b)-np.maximum(k-np.abs(a-b),0)**2/(4*k)


def cut(a,b,k):
    return -blend(-a,-b,k)


def sculpt(fdi):
    width,depth,height,length,bend,kind = profiles[fdi]
    u,v = 2*x/width,2*y/depth
    lower = fdi > 30
    index = fdi%10
    t = np.clip(-z/height,0,1)
    # Distal root curvature, elliptical cross-section and tapered tip.
    def root(cx,cy,dx,dy,rx,ry,end,curve):
        r = np.clip(z/end,0,1)
        a = (x-cx-dx*r-curve*r**2)/rx
        b = (y-cy-dy*r-.36*np.sin(np.pi*r))/ry
        radius = (1-.52*r)*np.sqrt(1-r**3)
        section = np.sqrt(a*a+b*b)*(1+.045*np.cos(4*np.arctan2(b,a)))
        return cut(cut((section-radius)*min(rx,ry),z-end,.28),-z-.45,.55)

    def peak(a,b,sx,sy):
        return np.exp(-((u-a)/sx)**2-((v-b)/sy)**2)

    if index <= 3:
        canine = index == 3
        # Narrow incisal edge, palatal hollow, marginal ridges and cingulum.
        thick = 1.04-(.77 if canine else .89)*t**1.65
        centre = -.24*t + (.16 if lower else 0)*t*t
        width_ratio = .74+.27*np.sin(t*1.72)-.11*v
        h = (u/width_ratio)**2
        contour = (h**1.42+abs((v-centre)/thick)**2.84)**(1/2.84)
        wall = (contour-1)*3
        wall += (.26 if canine else .52)*peak(0,.52,.52,.62)*np.exp(-((t-.58)/.24)**2)
        wall -= .38*peak(0,.9,.52,.43)*np.exp(-((t-.21)/.15)**2)
        if canine:
            wall -= .34*peak(-.09,-.86,.34,.52)
            edge = height-2.95*np.sqrt((u+.12)**2+.013)-.23*u
        else:
            edge = height-(.73 if kind=="lateral" else .45)*u**4-.16*u
            edge += .07*np.cos(9*u)
            wall += .09*(peak(-.32,-.8,.11,.44)+peak(.33,-.8,.11,.44))
        roots = [root(0,0,0,-.32,width*.325,depth*.44,length,bend)]
    else:
        # Distinct occlusal layouts. Coordinates are fractions of half-width/depth.
        patterns = {
            "bicuspid":[(-.06,-.55,1.9),(.03,.54,{14:1.13,15:1.71,34:.41}.get(fdi,1.2))],
            "tricuspid":[(-.04,-.53,1.95),(-.39,.45,1.49),(.41,.5,1.08)],
            "rhomboid":[(-.43,-.55,1.87),(.45,-.48,1.42),(-.43,.49,2.01),(.40,.48,.84)],
            "heart":[(-.38,-.50,1.62),(.41,-.49,1.18),(-.18,.44,1.97)],
            "five":[(-.53,-.44,1.65),(.08,-.54,1.48),(.63,-.23,1.08),(-.49,.46,1.89),(.36,.44,1.71)],
            "four":[(-.47,-.45,1.71),(.43,-.46,1.49),(-.45,.46,1.88),(.42,.43,1.73)],
            "wisdom":[(-.43,-.48,1.59),(.44,-.38,1.25),(-.38,.49,1.81),(.35,.47,1.32)]
        }
        skew = .13 if not lower and index>=6 else -.035
        a = u+skew*v
        b = v+.06*u
        power = 2.45 if index<6 or index==8 else 3.03
        contour = (abs(a)**power+abs(b)**power)**(1/power)
        swell = .78+.23*np.exp(-((t-.44)/.41)**2)
        wall = (contour-swell)*4+.18*u
        if kind=="heart":
            wall += .9*peak(.68,.66,.55,.57)
        if index>=6:
            wall += .2*peak(.03,-.95,.10,.41)
        edge = height-1.92+.52*(peak(-.76,0,.2,.6)+peak(.76,.03,.2,.6))
        for cx,cy,rise in patterns[kind]:
            edge += rise*peak(cx,cy,.48 if index<6 else .37,.36)
        edge -= .31*peak(0,0,.64,.07)+.33*peak(-.09,0,.19,.16)
        if index>=6 or kind=="tricuspid":
            edge -= .25*peak(0,.32 if index==5 else 0,.064,.7)
        if not lower and index>=6:
            edge += .46*np.exp(-((u+v)/.17)**2)*peak(0,0,.72,.72)
        if fdi==14:
            roots=[root(0,s*1.35,.1,s*1.52,1.91,1.7,length-(s+1)*.52,bend) for s in (-1,1)]
        elif index<6:
            roots=[root(0,0,0,.25,width*.32,depth*.40,length,bend)]
        elif lower:
            spread = {6:1.85,7:1.25,8:.15}[index]
            roots=[root(s*width*.191,0,s*spread,s*.26,1.96,3.37,length-(s+1)*.51,bend) for s in (-1,1)]
        else:
            spread = 1.14 if index==7 else .28
            roots=[root(s*1.52,-1.67,s*spread,-spread,1.55,1.93,length-1.1-.41*s,bend) for s in (-1,1)]
            roots.append(root(-.2,1.62,0,2.08*spread,2.21,1.88,length,bend*.58))

    body = cut(cut(wall,-z-edge,.79),z-(1.4 if index<=3 else 2.62),1.86)
    for branch in roots:
        body=blend(body,branch,1.66)
    return finish(body,step,start)


if __name__=="__main__":
    DEST.mkdir(parents=True,exist_ok=True)
    for fdi in profiles:
        mesh=sculpt(fdi)
        scene=trimesh.Scene()
        scene.add_geometry(mesh,node_name=f"tooth_{fdi}",geom_name=f"tooth_{fdi}")
        (DEST/f"tooth-{fdi}.glb").write_bytes(scene.export(file_type="glb",include_normals=True))
        print(fdi,len(mesh.faces),np.round(mesh.extents*1000,2),flush=True)
