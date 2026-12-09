# 職業ごとのアバター（32x32）。兵士風のちびキャラ。オリジナルデザイン。
from PIL import Image
N=32
def blank(): return [['.']*N for _ in range(N)]
def put(g,x,y,c):
    if 0<=x<N and 0<=y<N: g[y][x]=c
def rect(g,x0,y0,x1,y1,c):
    for y in range(y0,y1+1):
        for x in range(x0,x1+1): put(g,x,y,c)
def ellipse(g,cx,cy,rx,ry,c):
    for y in range(N):
        for x in range(N):
            if ((x+0.5-cx)/rx)**2+((y+0.5-cy)/ry)**2<=1: put(g,x,y,c)
def line(g,pts,c):
    for x,y in pts: put(g,x,y,c)
def outline(g):
    out=[r[:] for r in g]
    for y in range(N):
        for x in range(N):
            if g[y][x]=='.':
                for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
                    xx,yy=x+dx,y+dy
                    if 0<=xx<N and 0<=yy<N and g[yy][xx]!='.':
                        out[y][x]='o';break
    return out
def shade_right(g,src,dst,x_from):
    for y in range(N):
        for x in range(x_from,N):
            if g[y][x]==src: g[y][x]=dst

def legs(g,pants='l',boots='k'):
    rect(g,12,26,14,28,pants); rect(g,17,26,19,28,pants)
    rect(g,11,29,14,30,boots); rect(g,17,29,20,30,boots)

def knight():
    g=blank()
    legs(g,'M','k')
    # torso armor
    rect(g,10,17,21,25,'m'); rect(g,9,19,22,24,'m')
    rect(g,15,17,16,25,'M')  # center line
    rect(g,10,23,21,23,'t')  # belt (leather)
    put(g,15,23,'g'); put(g,16,23,'g')
    # tabard
    rect(g,12,18,19,22,'b'); rect(g,15,18,16,22,'y')  # cross emblem
    rect(g,13,20,18,20,'y')
    rect(g,12,24,19,25,'b')
    # pauldrons
    ellipse(g,9.5,18.5,2.6,2,'m'); ellipse(g,22.5,18.5,2.6,2,'m')
    # arms
    rect(g,22,20,23,24,'M'); rect(g,22,25,23,25,'s')
    # helmet
    ellipse(g,16,10.5,7.5,7.2,'m')
    rect(g,9,11,22,16,'m')
    rect(g,10,12,21,13,'e')  # visor slit
    rect(g,11,12,12,12,'E'); rect(g,19,12,20,12,'E')  # eye glint
    for y in range(4,17): put(g,16,y,'M') if g[y][16]=='m' else None
    rect(g,10,15,21,15,'M')
    # plume
    for i,(x,y) in enumerate([(16,3),(17,2),(18,1),(19,1),(20,2),(21,3),(22,4),(23,6)]):
        put(g,x,y,'c'); put(g,x,y+1,'c')
    # shield (left)
    ellipse(g,7,22,4.2,5.2,'b'); ellipse(g,7,22,2.8,3.8,'B')
    rect(g,6,19,7,25,'y'); rect(g,4,21,9,22,'y')
    # sword (right) upward
    rect(g,24,8,24,22,'w'); rect(g,25,9,25,22,'W'); put(g,24,7,'w')
    rect(g,22,23,27,23,'g'); rect(g,24,24,25,26,'t'); put(g,24,27,'g'); put(g,25,27,'g')
    shade_right(g,'m','M',20)
    return g

def mage():
    g=blank()
    legs(g,'B','k')
    # robe (long, flared)
    for y in range(17,29):
        w=(y-17)//3
        rect(g,10-w,y,21+w,y,'b')
    rect(g,15,17,16,28,'y')  # trim
    rect(g,10,22,21,22,'t'); put(g,15,22,'g'); put(g,16,22,'g')
    # sleeves
    rect(g,7,19,9,23,'b'); rect(g,22,19,24,23,'B'); rect(g,7,24,8,24,'s'); rect(g,23,24,24,24,'s')
    # face in shadow under hood
    ellipse(g,16,13,6.2,5,'d')
    rect(g,12,13,13,14,'p'); rect(g,18,13,19,14,'p')  # glowing eyes
    # hood/hat: wide brim + tall point bending
    rect(g,6,9,25,10,'b'); rect(g,5,10,26,10,'b')
    ellipse(g,16,8,6,4,'b')
    line(g,[(15,3),(16,3),(17,3),(15,4),(16,4),(17,4),(18,4),(18,2),(19,2),(19,1),(20,1),(21,1),(21,0)],'b')
    rect(g,10,8,21,8,'y')  # hat band
    put(g,15,8,'p'); put(g,16,8,'p')
    # hood sides framing face
    rect(g,9,11,10,17,'b'); rect(g,21,11,22,17,'B')
    # staff (left) with gem
    rect(g,5,6,5,28,'t'); rect(g,4,7,4,8,'g'); rect(g,6,7,6,8,'g')
    ellipse(g,5,4,2,2,'p'); put(g,4,3,'E')
    shade_right(g,'b','B',20)
    return g

def ranger():
    g=blank()
    legs(g,'l','k')
    # leather tunic
    rect(g,10,17,21,25,'v'); rect(g,9,19,22,24,'v')
    rect(g,10,22,21,22,'t'); put(g,15,22,'g')
    # strap diagonal
    for i in range(9): put(g,11+i,17+i,'t')
    # cloak over shoulders
    rect(g,9,16,22,18,'b'); rect(g,8,17,9,22,'b'); rect(g,22,17,23,22,'B')
    # arms
    rect(g,7,20,8,23,'v'); rect(g,7,24,8,24,'s'); rect(g,23,20,24,23,'V'); rect(g,23,24,24,24,'s')
    # face
    ellipse(g,16,11.5,6,5.2,'s')
    rect(g,12,11,13,12,'e'); rect(g,18,11,19,12,'e'); put(g,12,11,'E'); put(g,18,11,'E')
    # mask covering lower face
    rect(g,10,14,21,16,'B'); rect(g,11,13,20,13,'B') if False else None
    rect(g,10,14,21,16,'b')
    # hood
    ellipse(g,16,8,8,6,'b')
    rect(g,8,8,9,16,'b'); rect(g,22,8,23,16,'b')
    rect(g,10,6,21,9,'b')
    # cut hood opening
    ellipse(g,16,12,5.5,3.6,'s'); 
    rect(g,12,11,13,12,'e'); rect(g,18,11,19,12,'e'); put(g,12,11,'E'); put(g,18,11,'E')
    rect(g,10,14,21,16,'b')
    # hood tip back
    line(g,[(22,4),(23,5),(24,6),(25,7)],'b')
    # bow (right): arc
    for y in range(8,27):
        dx = int(round(3*(1-((y-17.5)/9.5)**2)))
        put(g,25+dx,y,'t')
    line(g,[(25,8),(25,26)],'.')
    for y in range(9,26): put(g,25,y,'w')
    # quiver arrows behind left shoulder
    line(g,[(8,13),(7,12),(9,13)],'y'); rect(g,7,14,8,16,'t')
    shade_right(g,'b','B',21); shade_right(g,'v','V',20)
    return g

def lancer():
    g=blank()
    legs(g,'l','k')
    # chainmail body
    rect(g,10,17,21,25,'m'); rect(g,9,19,22,24,'m')
    for y in range(17,26):
        for x in range(9,23):
            if g[y][x]=='m' and (x+y)%2==0: g[y][x]='M'
    # surcoat
    rect(g,12,18,19,25,'b'); rect(g,12,22,19,22,'t'); put(g,15,22,'g'); put(g,16,22,'g')
    rect(g,15,18,16,21,'y')
    # arms
    rect(g,7,19,8,23,'m'); rect(g,7,24,8,25,'s'); rect(g,23,19,24,23,'M'); rect(g,23,24,24,24,'s')
    # face
    ellipse(g,16,12.5,6.2,5,'s')
    rect(g,12,12,13,13,'e'); rect(g,18,12,19,13,'e'); put(g,12,12,'E'); put(g,18,12,'E')
    put(g,15,16,'S'); put(g,16,16,'S')
    # coif (mail hood) sides
    rect(g,9,10,10,18,'m'); rect(g,21,10,22,18,'M'); rect(g,10,17,21,18,'m')
    # kettle helmet: dome + wide brim
    ellipse(g,16,7,6.5,4.5,'m')
    rect(g,6,9,25,10,'m'); rect(g,7,11,24,11,'M')
    rect(g,10,8,21,8,'g') if False else None
    put(g,16,2,'M')
    # spear (left), long
    rect(g,5,2,5,29,'t')
    line(g,[(5,0),(4,1),(5,1),(6,1),(4,2),(6,2),(4,3),(5,3),(6,3)],'w'); put(g,5,0,'w')
    rect(g,4,4,6,4,'c')  # pennant base
    line(g,[(6,5),(7,5),(8,5),(6,6),(7,6),(6,7)],'c')
    shade_right(g,'m','M',20)
    return g


def cute_face(g, cy=12.5):
    ellipse(g,16,cy,6.6,5.6,'s')
    y=int(cy)-1
    rect(g,11,y,13,y+3,'e'); rect(g,19,y,21,y+3,'e')
    put(g,11,y,'E'); put(g,12,y,'E'); put(g,19,y,'E'); put(g,20,y,'E')
    put(g,13,y+3,'i'); put(g,21,y+3,'i')
    put(g,10,y+4,'r'); put(g,22,y+4,'r')
    put(g,16,y+5,'n')

def mage2():
    g=blank()
    legs(g,'B','k')
    for y in range(18,28):
        w=(y-18)//3
        rect(g,10-w,y,21+w,y,'b')
    rect(g,10,23,21,23,'y'); 
    rect(g,14,18,17,19,'y'); put(g,15,20,'p'); put(g,16,20,'p')  # brooch
    rect(g,7,20,9,23,'b'); rect(g,22,20,24,23,'B'); rect(g,7,24,8,24,'s'); rect(g,23,24,24,24,'s')
    # hair (pink-ish uses h) framing face
    ellipse(g,16,11,8,6,'h')
    rect(g,8,10,9,20,'h'); rect(g,22,10,23,20,'h')
    cute_face(g,13)
    # bangs
    for x in range(10,23):
        put(g,x,9,'h'); 
        if x%3!=1: put(g,x,10,'h')
    # big witch hat
    rect(g,5,7,26,8,'b'); rect(g,4,8,27,8,'b')
    ellipse(g,16,5.5,6,3.5,'b')
    line(g,[(17,1),(18,1),(16,2),(17,2),(18,2),(19,0),(20,0),(21,1)],'b')
    rect(g,10,6,21,6,'y'); put(g,21,5,'p'); put(g,22,5,'p')  # band + gem
    # star wand (left)
    rect(g,5,14,5,26,'t')
    line(g,[(5,10),(4,11),(5,11),(6,11),(3,12),(4,12),(5,12),(6,12),(7,12),(4,13),(6,13)],'y')
    shade_right(g,'b','B',21)
    return g

def paladin():
    g=blank()
    legs(g,'m','k')
    # white & gold armor
    rect(g,10,18,21,25,'m'); rect(g,9,20,22,24,'m')
    rect(g,12,19,19,24,'w'); rect(g,15,19,16,24,'y'); rect(g,13,21,18,21,'y')
    rect(g,10,25,21,25,'y')
    ellipse(g,9.5,19.5,2.6,2,'y'); ellipse(g,22.5,19.5,2.6,2,'y')
    rect(g,22,21,23,24,'M'); rect(g,22,25,23,25,'s')
    # open helm with face visible
    ellipse(g,16,11,8,7,'m')
    cute_face(g,13.5)
    rect(g,9,8,22,9,'m'); rect(g,9,10,10,18,'m'); rect(g,21,10,22,18,'M')
    rect(g,11,7,20,7,'y')
    # wings on helm
    line(g,[(7,6),(6,5),(5,4),(6,6),(7,7),(5,6),(6,7)],'w')
    line(g,[(24,6),(25,5),(26,4),(25,6),(24,7),(26,6),(25,7)],'w')
    # halo
    rect(g,12,1,19,1,'y'); put(g,11,2,'y'); put(g,20,2,'y'); rect(g,12,3,19,3,'y') if False else None
    # big shield with cross (left)
    rect(g,3,17,10,25,'w'); rect(g,4,26,9,26,'w'); rect(g,5,27,8,27,'w')
    rect(g,6,18,7,25,'y'); rect(g,4,20,9,21,'y')
    # mace (right)
    rect(g,24,14,24,25,'t'); ellipse(g,24.5,12.5,2,2,'y')
    shade_right(g,'m','M',20)
    return g

def healer():
    g=blank()
    legs(g,'w','k')
    # white robe with soft trim
    for y in range(18,28):
        w=(y-18)//3
        rect(g,10-w,y,21+w,y,'w')
    for y in range(18,28): put(g,15,y,'b'); put(g,16,y,'b')
    rect(g,10,22,21,22,'b')
    rect(g,13,19,18,19,'b')
    rect(g,7,20,9,23,'w'); rect(g,22,20,24,23,'W'); rect(g,7,24,8,24,'s'); rect(g,23,24,24,24,'s')
    # hair (soft, side braids)
    ellipse(g,16,11,8,6.2,'h')
    rect(g,8,11,9,21,'h'); rect(g,22,11,23,21,'h')
    put(g,8,22,'b'); put(g,23,22,'b')
    cute_face(g,13)
    for x in range(10,23):
        put(g,x,9,'h')
        if x not in (15,16): put(g,x,10,'h')
    # hood / veil
    ellipse(g,16,8,8.5,5,'w')
    rect(g,7,8,8,14,'w'); rect(g,24,8,25,14,'W')
    rect(g,11,10,20,10,'h')
    for x in range(10,23):
        if x%3==0: put(g,x,11,'h')
    # cross emblem on hood
    rect(g,15,4,16,8,'b'); rect(g,14,5,17,6,'b')
    # heart staff (right)
    rect(g,26,12,26,28,'t')
    line(g,[(24,8),(25,8),(27,8),(28,8),(23,9),(24,9),(25,9),(26,9),(27,9),(28,9),(29,9),(24,10),(25,10),(26,10),(27,10),(28,10),(25,11),(26,11),(27,11)],'r')
    put(g,24,9,'E')
    shade_right(g,'w','W',21)
    return g

def base_body(g, armor='m', armor2='M', tabard='b', emblem='y'):
    """騎士と同じ体つき（胴・肩当て・脚）。職業ごとに色と紋章だけ変える。"""
    legs(g,armor2,'k')
    rect(g,10,17,21,25,armor); rect(g,9,19,22,24,armor)
    rect(g,10,23,21,23,'t'); put(g,15,23,'g'); put(g,16,23,'g')
    rect(g,12,18,19,22,tabard); rect(g,12,24,19,25,tabard)
    ellipse(g,9.5,18.5,2.6,2,armor); ellipse(g,22.5,18.5,2.6,2,armor)
    rect(g,22,20,23,24,armor2); rect(g,22,25,23,25,'s')

def mage3():
    g=blank()
    base_body(g,'b','B','v','p')
    # robe skirt over legs
    for y in range(24,29):
        w=(y-24)//2
        rect(g,10-w,y,21+w,y,'b')
    rect(g,15,18,16,28,'y')
    rect(g,13,20,18,20,'y')
    # deep cowl: same silhouette as the knight's helm
    ellipse(g,16,10.5,7.5,7.2,'b'); rect(g,9,11,22,16,'b')
    # pointed tip falling back
    line(g,[(16,3),(17,2),(18,2),(19,1),(20,1),(21,2),(22,3),(23,4)],'b')
    # shadowed face with glowing eyes
    ellipse(g,16,13,5.2,3.6,'d'); rect(g,12,12,20,16,'d')
    rect(g,12,13,13,13,'p'); rect(g,18,13,19,13,'p')
    rect(g,10,9,21,9,'y')  # gold band
    put(g,15,8,'p'); put(g,16,8,'p')
    # grimoire (left), like the knight's shield position
    rect(g,3,19,9,25,'v'); rect(g,4,20,8,24,'V'); rect(g,5,21,7,23,'y'); put(g,6,22,'p')
    # staff (right) with crystal, like the knight's sword
    rect(g,24,8,24,27,'t'); rect(g,25,9,25,27,'k')
    ellipse(g,24.5,5.5,2,2.5,'p'); put(g,24,4,'E')
    rect(g,22,23,27,23,'g')
    shade_right(g,'b','B',20)
    return g

def paladin2():
    g=blank()
    base_body(g,'m','M','w','y')
    rect(g,15,18,16,22,'y'); rect(g,13,20,18,20,'y')  # gold cross on white tabard
    ellipse(g,9.5,18.5,2.6,2,'y'); ellipse(g,22.5,18.5,2.6,2,'y')  # gold pauldrons
    # great helm (white/gold) with cross-shaped visor
    ellipse(g,16,10.5,7.5,7.2,'w'); rect(g,9,11,22,16,'w')
    rect(g,10,12,21,12,'e'); rect(g,15,10,16,16,'e')
    put(g,12,12,'E'); put(g,19,12,'E')
    rect(g,10,15,21,15,'W'); rect(g,9,16,22,16,'y')
    rect(g,15,3,16,8,'y')  # crest ridge
    # wings
    line(g,[(8,7),(7,6),(6,5),(5,4),(7,7),(6,6),(5,6),(6,7)],'w')
    line(g,[(23,7),(24,6),(25,5),(26,4),(24,7),(25,6),(26,6),(25,7)],'w')
    # tower shield (left) with sun
    rect(g,3,16,10,25,'w'); rect(g,4,26,9,26,'w'); rect(g,5,27,8,27,'w')
    rect(g,4,17,9,25,'W') if False else None
    ellipse(g,6.5,21,2.2,2.2,'y')
    for x,y in [(6,17),(6,25),(3,21),(10,21)]: put(g,x,y,'y')
    # warhammer (right)
    rect(g,24,8,24,25,'t'); rect(g,22,4,27,7,'M'); rect(g,23,5,26,6,'m'); put(g,24,3,'M')
    rect(g,22,23,26,23,'g')
    shade_right(g,'w','W',20); shade_right(g,'m','M',20)
    return g

def healer2():
    g=blank()
    base_body(g,'m','M','w','b')
    rect(g,15,18,16,22,'b'); rect(g,13,20,18,20,'b')  # teal cross
    # robe tails
    for y in range(24,29):
        w=(y-24)//2
        rect(g,11-w,y,20+w,y,'w')
    rect(g,15,24,16,28,'b')
    # hooded coif with metal circlet, face in shadow + cloth mask
    ellipse(g,16,10.5,7.5,7.2,'w'); rect(g,9,11,22,16,'w')
    ellipse(g,16,12.5,5.2,3.8,'d')
    rect(g,12,12,13,12,'E'); rect(g,18,12,19,12,'E')
    rect(g,11,14,20,16,'b')  # mask
    rect(g,10,9,21,9,'m'); put(g,15,8,'b'); put(g,16,8,'b'); put(g,15,9,'b'); put(g,16,9,'b')
    # lantern (left)
    rect(g,6,17,6,19,'k'); rect(g,4,20,8,25,'k'); rect(g,5,21,7,24,'y'); put(g,6,22,'E')
    # staff (right) with ring and cross
    rect(g,24,9,24,27,'t')
    line(g,[(23,3),(24,3),(25,3),(22,4),(26,4),(22,5),(26,5),(22,6),(26,6),(23,7),(24,7),(25,7)],'m')
    put(g,24,5,'b'); put(g,24,4,'b'); put(g,24,6,'b'); put(g,23,5,'b'); put(g,25,5,'b')
    rect(g,22,23,26,23,'g')
    shade_right(g,'w','W',21)
    return g

CLASSES={'knight':knight(),'mage':mage3(),'paladin':paladin2(),'healer':healer2()}
def cape():
    g=blank()
    for y in range(18,29):
        w=(y-18)//3
        rect(g,8-w,y,9,y,'C'); rect(g,22,y,23+w,y,'C')
    return g
CAPE=cape()

PAL={'o':'#101020','n':'#b0485a','i':'#5b7fe0','r':'#f08a9a','m2':'','s':'#f2c49b','S':'#d79f78','e':'#1a1a2e','E':'#ffffff','d':'#22203a','p':'#7cf0ff',
 'm':'#b8bfcc','M':'#7d8597','b':'#3b5bdb','B':'#28409e','y':'#ffd54a','g':'#ffd54a','t':'#7a4b2a',
 'l':'#2b2f55','k':'#4a2f1e','w':'#e6eaf2','W':'#9aa3b8','c':'#d8344f','C':'#8f1f33','v':'#8a5a35','V':'#6a4226'}
CLASS_PAL={'knight':{'b':'#3b5bdb','B':'#28409e','h':'#6b3f2a'},'mage':{'b':'#7b3fc4','B':'#552a8c','h':'#f08ab4'},
 'paladin':{'b':'#e6eaf2','B':'#b8bfcc','h':'#e8c15a'},'healer':{'b':'#5cc8c0','B':'#3a9a93','h':'#c98a52'}}
def compose(name,level=1):
    g=blank()
    layers=([CAPE] if level>=5 else [])+[CLASSES[name]]
    for L in layers:
        for y in range(N):
            for x in range(N):
                if L[y][x]!='.': g[y][x]=L[y][x]
    return outline(g)
if __name__=='__main__':
    S=7
    sheet=Image.new('RGB',((N*S+10)*4,(N*S+10)*2),'#333')
    for r,lv in enumerate([1,5]):
        for i,name in enumerate(CLASSES):
            g=compose(name,lv)
            PAL.update(CLASS_PAL[name])
            im=Image.new('RGB',(N,N),'#0a0c1a')
            for y in range(N):
                for x in range(N):
                    if g[y][x]!='.': im.putpixel((x,y),tuple(int(PAL[g[y][x]][k:k+2],16) for k in (1,3,5)))
            sheet.paste(im.resize((N*S,N*S),Image.NEAREST),(i*(N*S+10),r*(N*S+10)))
    sheet.save('/tmp/classes.png')
