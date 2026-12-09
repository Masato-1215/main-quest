# 32x32 chibi hero, layered. Outputs layer strings and preview PNGs.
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
def outline(g):
    out=[row[:] for row in g]
    for y in range(N):
        for x in range(N):
            if g[y][x]=='.':
                for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
                    xx,yy=x+dx,y+dy
                    if 0<=xx<N and 0<=yy<N and g[yy][xx] not in '.':
                        out[y][x]='o';break
    return out

def body():
    g=blank()
    # legs
    rect(g,12,27,14,29,'l'); rect(g,17,27,19,29,'l')
    rect(g,11,30,14,30,'k'); rect(g,17,30,20,30,'k')
    # torso (tunic)
    rect(g,11,19,20,26,'b'); rect(g,10,21,21,26,'b')
    rect(g,18,19,20,26,'B'); rect(g,21,21,21,26,'B')
    rect(g,11,24,20,24,'g')  # belt
    put(g,15,24,'y'); put(g,16,24,'y')
    # collar / scarf
    rect(g,12,18,19,19,'c'); rect(g,13,20,14,22,'c'); put(g,13,23,'c')
    # arms
    rect(g,8,21,9,24,'b'); rect(g,8,25,9,26,'s')
    rect(g,22,21,23,24,'B'); rect(g,22,25,23,26,'s')
    # head
    ellipse(g,16,11.5,8.2,7.6,'s')
    # cheeks shade bottom
    for x in range(10,23): 
        if g[18][x]=='s': g[18][x]='S'
    # eyes (big)
    rect(g,11,11,13,14,'e'); rect(g,19,11,21,14,'e')
    put(g,11,11,'E'); put(g,12,11,'E'); put(g,19,11,'E'); put(g,20,11,'E')
    put(g,13,14,'i'); put(g,21,14,'i')
    # blush & mouth
    put(g,10,16,'r'); put(g,21,16,'r')
    put(g,15,17,'m'); put(g,16,17,'m')
    return g

def sword():
    g=blank()
    for i in range(9):
        put(g,24+i//2 if False else 24+i, 26-i-0,'w') if False else None
    # diagonal blade from hand (23,25) up-right
    pts=[(24,24),(25,23),(26,22),(27,21),(28,20),(29,19),(30,18)]
    for x,y in pts: put(g,x,y,'w'); put(g,x,y+1,'W')
    put(g,31,17,'w')
    # guard & hilt
    put(g,23,23,'g'); put(g,25,25,'g'); put(g,24,24,'g')
    return g

def hair(style):
    g=blank()
    if style=='short':
        ellipse(g,16,6.8,9.2,4.2,'h')
        # bangs
        for x,ys in [(8,13),(9,12),(10,10),(11,9),(12,10),(13,9),(14,10),(15,9),(16,10),(17,9),(18,10),(19,9),(20,10),(21,9),(22,12),(23,13)]:
            rect(g,x,5,x,ys,'h')
        # spikes
        for x,y in [(9,3),(12,2),(16,1),(20,2),(23,3),(11,3),(19,3)]:
            put(g,x,y,'h'); put(g,x,y+1,'h')
        rect(g,7,9,8,15,'h'); rect(g,24,9,25,15,'h')
    elif style=='long':
        ellipse(g,16,6.8,9.2,4.2,'h')
        rect(g,7,9,9,21,'h'); rect(g,23,9,25,21,'h')
        for x,ys in [(10,11),(11,10),(12,9),(13,10),(14,9),(15,10),(16,9),(17,10),(18,9),(19,10),(20,9),(21,10),(22,11)]:
            rect(g,x,5,x,ys,'h')
        put(g,7,22,'h'); put(g,25,22,'h')
    elif style=='pony':
        ellipse(g,16,6.8,9.2,4.2,'h')
        rect(g,7,9,8,14,'h'); rect(g,24,9,25,14,'h')
        for x,ys in [(9,12),(10,10),(11,9),(12,10),(13,9),(14,8),(15,9),(16,10),(17,9),(18,8),(19,9),(20,10),(21,9),(22,11),(23,12)]:
            rect(g,x,5,x,ys,'h')
        # ponytail to the right-back
        for i,(x,y) in enumerate([(25,5),(26,6),(27,7),(27,8),(28,9),(28,10),(28,11),(27,12),(27,13)]):
            put(g,x,y,'h'); put(g,x-1,y,'h')
        put(g,24,4,'g'); put(g,25,4,'g')  # hair tie
    # shading: hair on left edge lighter, right darker
    for y in range(N):
        for x in range(N):
            if g[y][x]=='h':
                if x>=21 and y>=6: g[y][x]='H'
                if y<=4 and x<=14: g[y][x]='L'
    return g

def cape():
    g=blank()
    for y in range(19,29):
        w=(y-19)//3
        rect(g,9-w,y,10,y,'C'); rect(g,21,y,22+w,y,'C')
    return g

def crown():
    g=blank()
    rect(g,12,1,20,2,'g'); 
    for x in (12,16,20): put(g,x,0,'g')
    put(g,16,1,'r')
    return g

LAYERS={'body':body(),'sword':sword(),'cape':cape(),'crown':crown(),'short':hair('short'),'long':hair('long'),'pony':hair('pony')}

def compose(style,level):
    order=[]
    if level>=5: order.append('cape')
    order += ['body',style,'sword']
    if level>=10: order.append('crown')
    g=blank()
    for name in order:
        L=LAYERS[name]
        for y in range(N):
            for x in range(N):
                if L[y][x]!='.': g[y][x]=L[y][x]
    return outline(g)

PAL={'o':'#141428','s':'#f6cfa8','S':'#e0a982','e':'#2a2140','i':'#5b7fe0','E':'#ffffff','r':'#f08a9a','m':'#b0485a',
 'h':'#6b3f2a','H':'#4e2c1d','L':'#8f5a3c','b':'#3b6fd8','B':'#2a4fa6','g':'#ffd54a','y':'#fff3b0',
 'l':'#2b2f55','k':'#6b4226','w':'#e6eaf2','W':'#9aa3b8','c':'#d8344f','C':'#a3223a'}
if __name__=='__main__':
    import sys
    imgs=[]
    for style in ['short','long','pony']:
        for lv in [1,5,10]:
            g=compose(style,lv)
            im=Image.new('RGB',(N,N),'#0a0c1a')
            for y in range(N):
                for x in range(N):
                    if g[y][x]!='.': im.putpixel((x,y),tuple(int(PAL[g[y][x]][i:i+2],16) for i in (1,3,5)))
            imgs.append(im.resize((N*6,N*6),Image.NEAREST))
    sheet=Image.new('RGB',(N*6*3+20,N*6*3+20),'#333')
    for i,im in enumerate(imgs):
        sheet.paste(im,((i%3)*(N*6+10),(i//3)*(N*6+10)))
    sheet.save('/tmp/sprites.png')
