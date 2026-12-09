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

CLASSES={'knight':knight(),'mage':mage(),'ranger':ranger(),'lancer':lancer()}
def cape():
    g=blank()
    for y in range(18,29):
        w=(y-18)//3
        rect(g,8-w,y,9,y,'C'); rect(g,22,y,23+w,y,'C')
    return g
CAPE=cape()

PAL={'o':'#101020','s':'#f2c49b','S':'#d79f78','e':'#1a1a2e','E':'#ffffff','d':'#22203a','p':'#7cf0ff',
 'm':'#b8bfcc','M':'#7d8597','b':'#3b5bdb','B':'#28409e','y':'#ffd54a','g':'#ffd54a','t':'#7a4b2a',
 'l':'#2b2f55','k':'#4a2f1e','w':'#e6eaf2','W':'#9aa3b8','c':'#d8344f','C':'#8f1f33','v':'#8a5a35','V':'#6a4226'}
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
            im=Image.new('RGB',(N,N),'#0a0c1a')
            for y in range(N):
                for x in range(N):
                    if g[y][x]!='.': im.putpixel((x,y),tuple(int(PAL[g[y][x]][k:k+2],16) for k in (1,3,5)))
            sheet.paste(im.resize((N*S,N*S),Image.NEAREST),(i*(N*S+10),r*(N*S+10)))
    sheet.save('/tmp/classes.png')
