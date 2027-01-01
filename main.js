// GBY-Thiings. Network and catalog parsing stay in WebKit. Sketch gets
// a single validated PNG only after an explicit insert or replace action.
var sk=require('sketch/dom'),ui=require('sketch/ui');
var sessionKey='local.gby.sketch.thiings.shelf';
function selectionKey(doc){
 if(!doc)throw Error('请先打开一个 Sketch 文档');
 return [doc.id,doc.selectedPage.id,doc.selectedLayers.layers.map(function(l){return l.id}).join(',')].join('/');
}
function frameUnderPoint(page,point){
  var parent=page,center=point;
  for(var depth=0;depth<32;depth++){
    var layers=parent.layers,next=null;
    for(var i=layers.length-1;i>=0;i--){
      var l=layers[i];
      if(l.hidden||l.locked||!l.isFrame||l.isGraphicFrame||l.type==='SymbolMaster'||l.isVariantSet)continue;
      var pos=l.sketchObject.convertPoint_fromCoordinateSpace(point,null);
      if(pos.x<0||pos.y<0||pos.x>l.frame.width||pos.y>l.frame.height)continue;
      next=l;center=pos;break;
    }
    if(!next)break;
    parent=next;
  }
  return {parent:parent,center:center}
}
function placeItem(doc,job,encoded){
 if(job.key!==selectionKey(doc))throw Error('选区已变化，请重新操作');
 var page=doc.selectedPage,sel=doc.selectedLayers.layers,ref=!job.point&&sel.length===1?sel[0]:null;
 var p=page,s=job.size,x=0,y=0,index=-1,zoom=false,replace=job.mode==='replace';
 if(!/^iVBORw0KGgo/.test(encoded)||encoded.length>12*1024*1024)throw Error('图标文件格式不正确');
 if(replace&&(!ref||ref.type!=='Image'||ref.isMask||ref.hasClippingMask))throw Error('替换时请选中一个普通图片图层');
 for(var c=ref;c&&c.type!=='Page';c=c.parent)if(c.locked)throw Error('图层或父级已锁定');
 if(job.mode==='drop'){
  if(!job.point)throw Error('请拖到画布上');
  var spot=frameUnderPoint(page,NSMakePoint(job.point.x,job.point.y));
  p=spot.parent;x=spot.center.x-s/2;y=spot.center.y-s/2
 }else if(ref&&!replace&&ref.isFrame&&!ref.isGraphicFrame){
  p=ref;x=(p.frame.width-s)/2;y=(p.frame.height-s)/2
 }else if(ref&&ref.parent&&['Page','Artboard','Group','SymbolMaster'].indexOf(ref.parent.type)>=0){
  p=ref.parent;
  if(replace){
   index=ref.index;s=Math.min(ref.frame.width,ref.frame.height);
   if(s<.5||s>8192)throw Error('目标图片尺寸不合适');
   x=ref.frame.x+(ref.frame.width-s)/2
  }else x=ref.frame.x+ref.frame.width+12;
  y=ref.frame.y+(ref.frame.height-s)/2
 }else{
  if(replace)throw Error('请选中普通的图片图层');
  zoom=true;page.layers.forEach(function(l){x=Math.max(x,l.frame.x+l.frame.width+24)})
 }
 if(p.stackLayout)throw Error('请在普通画框或页面上插入');
 var bytes=NSData.alloc().initWithBase64EncodedString_options(encoded,0);
 if(!bytes||Number(bytes.length())<64)throw Error('无法读取图标');
 var img=NSImage.alloc().initWithData(bytes);
 if(!img||!img.isValid())throw Error('无法解码图片');
 var layer=new sk.Image({image:img,name:'Thiings / '+job.name,frame:{x:x,y:y,width:s,height:s}});
 var undo=doc.sketchObject.undoManager();
 if(undo)undo.beginUndoGrouping();
 try{
  layer.parent=p;
  if(!layer.parent||layer.parent.id!==p.id)throw Error('无法加入当前图层组');
  if(replace){layer.index=index;layer.transform=ref.transform}
  require('sketch/settings').setLayerSettingForKey(layer,'source','https://www.thiings.co/things/'+job.slug);
  doc.selectedLayers.layers=[layer];
  if(undo)undo.setActionName(replace?'替换 3D 图标':'插入 3D 图标');
  if(replace)ref.remove()
 }catch(e){
  if(layer.parent)layer.remove();
  try{doc.selectedLayers.layers=sel}catch(ignore){}
  throw e
 }finally{if(undo)undo.endUndoGrouping()}
 if(zoom){try{doc.centerOnLayer(layer)}catch(ignore){}}
 return layer
}

// The last expanded GBY panel owns the wide slot. No panel opens a peer.
var ownerKey='local.gby.sidebar.active.v1';
var peerKey='local.iconshelf.sketch.shelf2';
var isoKey='local.gby.sketch.projection25d.shelf';
var railKey='local.pluginshelf.sketch.panel';
// All GBY panels occupy the same slot. Only the visible frame is limited by
// the current Sketch window. The rail and collapsed tabs never supply a width.
var gbyWidthKey='local.gby.sidebar.preferredWidth.v2';
var gbyPreferredWidth=248;
function gbyClampWidth(n){
 return Math.max(248,Math.min(1000,Math.round(n)))
}
function gbyStoreWidth(dict,width){
 dict.setObject_forKey(NSString.stringWithString(String(width)),gbyWidthKey);
 try{NSUserDefaults.standardUserDefaults().setInteger_forKey(width,gbyWidthKey)}catch(ignore){}
}
function gbyReadWidth(dict){
 var n=Number(dict.objectForKey(gbyWidthKey));
 if(!(n>=248&&n<=1000)){
  try{n=Number(NSUserDefaults.standardUserDefaults().integerForKey(gbyWidthKey))}catch(ignore){}
  if(!(n>=248&&n<=1000)){
   // Migrate once, before changing ownership, preferring the open panel.
   var active=String(dict.objectForKey(ownerKey));
   var view=gbySessions.indexOf(active)>=0?dict.objectForKey(active):null;
   n=view?Number(view.frame().size.width):0;
   if(!(n>=248)){
    try{n=Number(require('sketch/settings').settingForKey('gbyWidth.v1'))}catch(ignore){}
   }
   n=isFinite(n)&&n>0?gbyClampWidth(n):248;
   gbyStoreWidth(dict,n);
  }else{
   dict.setObject_forKey(NSString.stringWithString(String(n)),gbyWidthKey);
  }
 }
 gbyPreferredWidth=gbyClampWidth(n);
}
var gbySessions=["local.iconshelf.sketch.shelf2", "local.gby.sketch.projection25d.shelf", "local.gby.sketch.chart.shelf", "local.gby.sketch.splitshape.shelf", "local.gby.sketch.rename.shelf", "local.gby.sketch.line.shelf", "local.gby.sketch.cloud.shelf", "local.gby.sketch.bar.shelf", "local.gby.sketch.heat.shelf", "local.gby.sketch.thiings.shelf", "local.gby.sketch.chinalogo.shelf", "local.gby.sketch.jelly.shelf"];
function notifyPanels(dict){
  gbySessions.concat(railKey).forEach(function(key){
    if(key===sessionKey)return;
    var view=dict.objectForKey(key);
    if(view&&view.respondsToSelector('evaluateJavaScript:completionHandler:')){
      view.evaluateJavaScript_completionHandler('window.gbyLayoutSync && window.gbyLayoutSync()',null)
    }
  })
}
function setSlot(dict,expanded){
  if(expanded)gbyReadWidth(dict);
  if(expanded)dict.setObject_forKey(NSString.stringWithString(sessionKey),ownerKey);
  else if(String(dict.objectForKey(ownerKey))===sessionKey)dict.removeObjectForKey(ownerKey);
  notifyPanels(dict)
}
// Use the AppKit window and the visible split panes only. Never change a
// divider, Sketch's view constraints, or the size of a document view.
function activeHost(){
  var ctrl=NSDocumentController.sharedDocumentController();
  var doc=ctrl.currentDocument(),docs=ctrl.documents();
  if(!doc&&docs.count()===1)doc=docs.firstObject();
  if(!doc){
    var app=NSApplication.sharedApplication(),ordered=app.orderedWindows();
    for(var j=0;j<ordered.count();j++){
      var candidate=ordered.objectAtIndex(j);
      if(!candidate.isVisible()||!candidate.windowController())continue;
      var source=candidate.windowController().document();
      if(source&&docs.containsObject(source))return candidate;
    }
  }
  if(!doc)return null;
  var ctrls=doc.windowControllers();
  var main=NSApplication.sharedApplication().mainWindow(),visible=null;
  for(var i=0;i<ctrls.count();i++){
    var w=ctrls.objectAtIndex(i).window();
    if(w && w.isVisible()){
      if(main && w.windowNumber()===main.windowNumber())return w;
      if(!visible)visible=w;
    }
  }
  return visible;
}
// The same split can report [sidebar, canvas, inspector] or
// [sidebar, inspector, canvas]. Never infer geometry from subview indices.
function gbyCanvas(root){
  var bounds=root.bounds(),left=Number(bounds.origin.x),right=left+Number(bounds.size.width);
  function box(view){
    var f=view.convertRect_toView(view.bounds(),root);
    var x=Number(f.origin.x),width=Number(f.size.width);
    if(width<15 || x+width<=left || x>=right)return null;
    return {left:Math.max(left,x),right:Math.min(right,x+width)};
  }
  try{
    var host=root.window(),doc=host.windowController().document();
    var view=doc&&doc.contentDrawView();
    if(view&&view.window()&&view.window().isEqual(host)&&!view.isHidden()){
      var canvas=box(view);
      if(canvas)return canvas;
    }
  }catch(ignore){}
  // A document may still be attaching its drawing view during tab switches.
  var subs=root.subviews();
  for(var i=0;i<subs.count();i++){
    var split=subs.objectAtIndex(i);
    if(!split.isKindOfClass(NSSplitView.class())||!split.isVertical()||split.isHidden())continue;
    var items=split.subviews(),visible=[];
    for(var j=0;j<items.count();j++){
      var item=items.objectAtIndex(j);
      if(item.isHidden()||split.isSubviewCollapsed(item))continue;
      var rect=box(item);
      if(rect)visible.push(rect);
    }
    visible.sort(function(a,b){return a.left-b.left});
    if(visible.length===3)return visible[1];
    if(visible.length===2){
      var first=visible[0],last=visible[1];
      return first.right-first.left>last.right-last.left?first:last;
    }
    if(visible.length===1)return visible[0];
  }
  return {left:left,right:right-Math.min(262,(right-left)*.29)};
}

function shelfFrame(root,mini){
  var b=root.bounds(),canvas=gbyCanvas(root),edge=canvas.right,canvasLeft=canvas.left;
  var top=50,dock=NSThread.mainThread().threadDictionary(),rail=dock.objectForKey(railKey);
  var mounted=gbySessions.filter(function(k){return !!dock.objectForKey(k)});
  var room=Math.floor(edge-canvasLeft)-((rail||mounted.length>1)?44:0);
  if(mini){
    var active=String(dock.objectForKey(ownerKey));
    var other=mounted.indexOf(active)>=0?dock.objectForKey(active):null;
    if(other&&other.window()&&other.window().isEqual(root.window()))edge-=Math.max(248,Math.round(other.frame().size.width));
    var tabs=mounted.filter(function(k){return k!==active});
    top+=50*Math.max(0,tabs.indexOf(sessionKey));
    var handleY=b.origin.y+(root.isFlipped()?top:b.size.height-top-44);
    return NSMakeRect(Math.floor(edge-44),Math.round(handleY),44,44);
  }
  var width=gbyClampWidth(Math.min(gbyPreferredWidth,room));
  var y=b.origin.y+(root.isFlipped()?top:0);
  return NSMakeRect(Math.floor(edge-width),Math.round(y),width,Math.max(100,Math.floor(b.size.height-top)));
}
// Paint only the strip behind Sketch's own top controls. The two existing
// panes keep their positions, and the native toolbar stays above the strip.
function backdropHost(root,rect){
  var subs=root.subviews(),point=rect.origin.x+rect.size.width/2;
  var pane=null;
  for(var i=0;i<subs.count();i++){
    var split=subs.objectAtIndex(i);
    if(!split.isKindOfClass(NSSplitView.class())||!split.isVertical()||split.isHidden())continue;
    var sections=split.subviews();
    for(var j=0;j<sections.count();j++){
      var part=sections.objectAtIndex(j),frame=part.convertRect_toView(part.bounds(),root);
      if(!part.isHidden() && frame.origin.x<point && point<frame.origin.x+frame.size.width){pane=part;break}
    }
    break;
  }
  for(var depth=0;pane&&depth<6;depth++){
    var kids=pane.subviews(),base=null,sz=pane.bounds().size;
    for(var k=0;k<kids.count();k++){
      var child=kids.objectAtIndex(k);
      if(child.isHidden()||child.frame().size.width<sz.width*.94||child.frame().size.height<sz.height*.94)continue;
      if(base)return base;
      base=child;
    }
    pane=base;
  }
  return null;
}
// Ask the owning view to release its timers, native handles and layout slot.
// A second close, or closing a folded panel, must never toggle another tool.
function onClose(context){
  var view=NSThread.mainThread().threadDictionary().objectForKey(sessionKey);
  if(!view)return;
  view.evaluateJavaScript_completionHandler("window.webkit.messageHandlers.thiingsView.postMessage(JSON.stringify({op:'close'}))",null);
}
function onRun(context){
  var dict=NSThread.mainThread().threadDictionary(),old=dict.objectForKey(sessionKey);
  if(old){old.evaluateJavaScript_completionHandler('window.toggleThiings && window.toggleThiings()',null);return}
  var hostWindow=activeHost();
  if(!hostWindow){ui.message('请先打开一个 Sketch 文档');return}
  gbyReadWidth(dict);
  var fiber=require('sketch/async').createFiber();
  var web,bridge,ctl,timer=null,dead=false,ready=false;
  var hostNum=null,prevBox='',mini=false,misses=0;
  var cap=null,capEdge=null,capKey='',night=false;
  function dropCap(){
    if(capEdge)capEdge.removeFromSuperview();
    if(cap)cap.removeFromSuperview();
    cap=null;capEdge=null;capKey='';
  }
  function paintStrip(back,frame,color){
    var box=NSBox.alloc().initWithFrame(frame);
    box.setTitlePosition(0);box.setBoxType(4);box.setBorderWidth(0);
    box.setCornerRadius(0);box.setTransparent(false);
    box.setFillColor(color);
    box.setAutoresizingMask(back.isFlipped()?33:9);
    back.addSubview(box);
    box.setFrame(frame);
    return box;
  }
  function updateCap(root,rect,token){
    if(mini){dropCap();return}
    var key=String(root.window().windowNumber())+':'+token+':'+String(night);
    if(cap&&capEdge&&capEdge.window()&&capKey===key&&cap.window()&&cap.window().isEqual(root.window()))return;
    try{
      var back=backdropHost(root,rect);
      if(back&&cap&&capEdge&&cap.superview()&&cap.superview().isEqual(back)&&capKey.split(':').pop()===String(night)){
        var bb=root.bounds(),yy=bb.origin.y+(root.isFlipped()?0:bb.size.height-50);
        cap.setFrame(back.convertRect_fromView(NSMakeRect(rect.origin.x,yy,rect.size.width,50),root));
        capEdge.setFrame(back.convertRect_fromView(NSMakeRect(rect.origin.x,yy,1,50),root));
        capKey=key;return
      }
      dropCap();
      if(!back)return;
      var b=root.bounds(),y=b.origin.y+(root.isFlipped()?0:b.size.height-50);
      var strip=NSMakeRect(rect.origin.x,y,rect.size.width,50);
      var mapped=back.convertRect_fromView(strip,root);
      var tone=night?NSColor.colorWithSRGBRed_green_blue_alpha(35/255,36/255,41/255,1):NSColor.whiteColor();
      cap=paintStrip(back,mapped,tone);
      // Continue the WebView's 1 pt --edge border under the toolbar.
      var line=night?NSColor.colorWithSRGBRed_green_blue_alpha(55/255,57/255,64/255,1):NSColor.colorWithSRGBRed_green_blue_alpha(237/255,237/255,237/255,1);
      capEdge=paintStrip(back,back.convertRect_fromView(NSMakeRect(strip.origin.x,strip.origin.y,1,strip.size.height),root),line);
      capKey=key;
    }catch(ignore){dropCap()}
  }

  function evalPanel(js){if(!dead&&web)web.evaluateJavaScript_completionHandler(js,null)}
  function clean(){
    if(dead)return;
    dead=true;dropCap();
    if(timer!==null){clearInterval(timer);timer=null}
    try{if(ctl)ctl.removeScriptMessageHandlerForName('thiingsView')}catch(ignore){}
    job=null;clearDrag();if(web){web.stopLoading();web.removeFromSuperview()}
    if(dict.objectForKey(sessionKey)){
      dict.removeObjectForKey(sessionKey);setSlot(dict,false)
    }
  }
  function finish(){if(dead)return;clean();setTimeout(function(){fiber.cleanup()},20)}
  // The AppKit backing surface extends beyond the rounded HTML button.
  // Mask its two left corners (minX/minY and minX/maxY) only when folded.
  var clipped=false;
  function clipHandle(){
    if(mini===clipped)return;
    var layer=web.layer();
    if(!layer||!layer.respondsToSelector('setMaskedCorners:'))return;
    layer.setMaskedCorners(mini?5:15);
    layer.setCornerRadius(mini?11:0);
    layer.setMasksToBounds(mini);
    clipped=mini;
  }
  function gbyResize(data){
    if(mini||!web||!web.window()||String(dict.objectForKey(ownerKey))!==sessionKey)return;
    if(typeof data.width!=='number'||!isFinite(data.width))return;
    var requested=gbyClampWidth(data.width);
    if(requested!==gbyPreferredWidth){
      gbyPreferredWidth=requested;
      attach(web.window());
    }
    if(data.commit===true){
      gbyStoreWidth(dict,gbyPreferredWidth);
      notifyPanels(dict);
    }
  }
  function gbyTrackRail(rect,host){
    if(mini||String(dict.objectForKey(ownerKey))!==sessionKey)return;
    var rail=dict.objectForKey(railKey);
    if(!rail||!rail.superview()||!rail.superview().isEqual(host.contentView()))return;
    var f=rail.frame(),x=rect.origin.x-f.size.width;
    if(Number(f.origin.x)!==x)rail.setFrameOrigin(NSMakePoint(x,f.origin.y));
  }
  function attach(host){
    var folded=String(dict.objectForKey(ownerKey))!==sessionKey;
    if(mini!==folded){
      mini=folded;
      if(mini){job=null;clearDrag()}
      if(ready)evalPanel('window.syncThiings('+String(mini)+')');
    }
    var root=host.contentView(),rect=shelfFrame(root,mini);
    var token=String(NSStringFromRect(rect)),num=host.windowNumber();
    updateCap(root,rect,token);
    if(hostNum!==num || !web.superview() || !web.superview().isEqual(root)){
      web.removeFromSuperview();
      web.setAutoresizingMask(mini?(root.isFlipped()?33:9):17);
      web.setFrame(rect);
      root.addSubview(web);
      hostNum=num;
      prevBox=token;
    }else if(prevBox!==token || String(NSStringFromRect(web.frame()))!==token){
      web.setAutoresizingMask(mini?(root.isFlipped()?33:9):17);
      web.setFrame(rect);prevBox=token;
    }
    if(!mini)gbyTrackRail(rect,host);
    clipHandle();
  }

  function follow(){
    if(dead)return;
    try{
      var host=activeHost();
      if(!host){
        clearDrag();if(++misses>=5&&NSDocumentController.sharedDocumentController().documents().count()===0)finish();
        return;
      }
      attach(host);misses=0;
      if(dragState){
        if(!dragState.host.isEqual(host))clearDrag();
        else if(Number(NSEvent.pressedMouseButtons())&1)dragState.up=0;
        else if(++dragState.up>=4)clearDrag()
      }
    }catch(e){if(++misses>6)finish()}
  }
  var job=null;
  // Keep a small feedback image only. Convert the release to a page coordinate
  // before asking WebKit for the original, so zoom and scrolling cannot move it.
  var dragState=null;
  function clearDrag(){
    var prev=dragState;dragState=null;
    if(prev&&prev.ghost)prev.ghost.removeFromSuperview()
  }
  function windowPoint(data){
    if(!Number.isFinite(data.x)||!Number.isFinite(data.y))throw Error('无效的拖放位置');
    return web.convertPoint_toView(NSMakePoint(data.x,web.isFlipped()?data.y:web.bounds().size.height-data.y),null)
  }
  function moveDrag(data){
    var d=dragState;
    if(!d||d.id!==data.id||!d.ghost)return;
    var pt=d.root.convertPoint_fromView(windowPoint(data),null);
    d.ghost.setFrameOrigin(NSMakePoint(pt.x-d.side/2,pt.y-d.side/2))
  }
  function startDrag(data){
    clearDrag();
    var doc=sk.getSelectedDocument(),host=web.window();
    if(!doc||!host||job||!(data.size>=8&&data.size<=2048))return;
    var view=doc.sketchObject.contentDrawView();
    if(!view||!view.window()||!view.window().isEqual(host))return;
    var d=dragState={id:data.id,slug:data.slug,host:host,root:host.contentView(),key:selectionKey(doc),up:0};
    try{
      var preview=data.preview;
      if(typeof preview!=='string'||preview.length>64000||!/^iVBORw0KGgo/.test(preview))return;
      var bytes=NSData.alloc().initWithBase64EncodedString_options(preview,0);
      var image=bytes&&NSImage.alloc().initWithData(bytes);
      if(!image||!image.isValid())return;
      var side=d.side=Math.min(180,Math.max(24,data.size*Number(view.zoomValue())));
      d.ghost=NSImageView.alloc().initWithFrame(NSMakeRect(0,0,side,side));
      d.ghost.setImageScaling(1);d.ghost.setImage(image);d.ghost.setAlphaValue(.8);
      moveDrag(data);d.root.addSubview(d.ghost)
    }catch(ignore){}
  }
  function dropPoint(data,doc){
    var d=dragState;clearDrag();
    if(!d||d.id!==data.dragId||d.slug!==data.slug||!web.window()||
       !web.window().isEqual(d.host)||!d.host.isMainWindow()||selectionKey(doc)!==d.key)return null;
    var view=doc.sketchObject.contentDrawView(),winPoint=windowPoint(data);
    if(!view||!view.window()||!view.window().isEqual(d.host))return null;
    var hit=d.root.hitTest(d.root.convertPoint_fromView(winPoint,null));
    if(!hit||(!hit.isEqual(view)&&!hit.isDescendantOf(view)))return null;
    var local=view.convertPoint_fromView(winPoint,null);
    if(!NSPointInRect(local,view.visibleRect()))return null;
    var point=view.convertPointToPage(local);
    return isFinite(point.x)&&isFinite(point.y)?{x:Number(point.x),y:Number(point.y)}:null
  }
  // Fixed location. The web panel can never supply a path, only an asset key.
  function thumbnailStore(data){
    if(!Number.isSafeInteger(data.id))return;
    var result={id:data.id,ok:false};
    try{
      var fm=NSFileManager.defaultManager();
      var base=fm.URLsForDirectory_inDomains(14,1).firstObject().URLByResolvingSymlinksInPath();
      var dir=base.URLByAppendingPathComponent('GBY-Thiings').URLByAppendingPathComponent('Thumbnails');
      if(String(dir.URLByResolvingSymlinksInPath().path())!==String(dir.path()))throw Error('目录异常');
      if(!fm.fileExistsAtPath(dir.path())&&!fm.createDirectoryAtURL_withIntermediateDirectories_attributes_error(dir,true,null,null))throw Error('无法建立缓存');
      if(data.action==='open'){
        result.ok=!!NSWorkspace.sharedWorkspace().openURL(dir)
      }else if(data.action==='list'){
        var files=fm.contentsOfDirectoryAtPath_error(dir.path(),null);
        if(!files)throw Error('无法读取目录');
        result.names=String(files.componentsJoinedByString('\n'));
        result.ok=true
      }else{
        var name=data.name;
        if(typeof name!=='string'||name.length>248||!/^[a-z0-9-]{1,180}\.[a-zA-Z0-9_-]{12,80}\.(webp|avif|png)$/.test(name))throw Error('名称无效');
        var item=dir.URLByAppendingPathComponent(name);
        if(String(item.URLByResolvingSymlinksInPath().path())!==String(item.path()))throw Error('路径异常');
        if(data.action==='read'){
          if(fm.fileExistsAtPath(item.path())){
            var info=fm.attributesOfItemAtPath_error(item.path(),null);
            if(!info||String(info.fileType())!=='NSFileTypeRegular'||Number(info.fileSize())>98304)throw Error('缓存无效');
            var bytes=NSData.dataWithContentsOfURL(item);
            if(bytes)result.value=String(bytes.base64EncodedStringWithOptions(0))
          }
          result.ok=true
        }else if(data.action==='save'){
          var value=data.value;
          if(typeof value!=='string'||value.length>131072||value.length<32||!/^[A-Za-z0-9+/]+=*$/.test(value))throw Error('数据异常');
          if(!(/\.webp$/.test(name)&&/^UklGR/.test(value)||
            /\.avif$/.test(name)&&/^[A-Za-z0-9+/]{6}Z0eXBhdm/.test(value)||
            /\.png$/.test(name)&&/^iVBORw0KGgo/.test(value)))throw Error('图片类型错误');
          var imageBytes=NSData.alloc().initWithBase64EncodedString_options(value,0);
          result.ok=!!(imageBytes&&imageBytes.writeToURL_atomically(item,true))
        }
      }
    }catch(ignore){result.ok=false}
    evalPanel('window.thumbReply('+JSON.stringify(result)+')')
  }

  function reply(type,id,info){
    evalPanel('window.hostReply('+JSON.stringify({type:type,id:id,info:info})+')')
  }
  function receive(body){
    if(dead)return;
    var data;
    try{
      var raw=String(body);if(raw.length>140000)return;
      data=JSON.parse(raw);
      if(data.op==='close'){job=null;finish();return}
      if(data.op==='ready'||data.op==='appearance'){
        night=!!data.night;
        if(data.op==='ready')ready=true;
        if(web.window())attach(web.window());
        if(data.op==='ready')evalPanel('window.nativeCacheAvailable=true;window.syncThiings('+String(mini)+')');
        return
      }
      if(data.op==='thumbStore'){thumbnailStore(data);return}
      if(data.op==='gbyWidth'){gbyResize(data);return}
      if(data.op==='syncDock'){follow();return}
      if(data.op==='shrink'){job=null;clearDrag();setSlot(dict,!data.value);follow();return}
      if(data.op==='cancel'){if(job&&data.id===job.id)job=null;return}
      if(mini||String(dict.objectForKey(ownerKey))!==sessionKey)return;
      if(data.op==='link'){
        var path=data.target;
        if(typeof path==='string'&&/^(terms|pricing|things(?:\/[a-z0-9-]{1,180})?)$/.test(path))
          NSWorkspace.sharedWorkspace().openURL(NSURL.URLWithString('https://www.thiings.co/'+path));
        return
      }
      if(data.op==='credit'){
        var pb=NSPasteboard.generalPasteboard();pb.clearContents();
        pb.setString_forType('3D icons by Thiings · https://www.thiings.co',NSPasteboardTypeString);
        reply('credit',0,'已复制署名');return
      }
      if(!Number.isSafeInteger(data.id))return;
      if(data.op==='dragBegin'){startDrag(data);return}
      if(data.op==='dragMove'){moveDrag(data);return}
      if(data.op==='dragCancel'){if(dragState&&dragState.id===data.id)clearDrag();return}
      if(data.op==='begin'){
        if(typeof data.slug!=='string'||!/^[a-z0-9-]{1,180}$/.test(data.slug)||
           ['insert','replace','drop'].indexOf(data.mode)<0||!(data.size>=8&&data.size<=2048&&data.size*2%1===0))throw Error('请检查图标与尺寸');
        var doc=sk.getSelectedDocument(),key=selectionKey(doc);
        if(data.mode==='replace'&&(doc.selectedLayers.layers.length!==1||doc.selectedLayers.layers[0].type!=='Image'))throw Error('请先选中要替换的图片图层');
        var point=data.mode==='drop'?dropPoint(data,doc):null;
        if(data.mode==='drop'&&!point){reply('cancelled',data.id);return}
        job={id:data.id,point:point,mode:data.mode,size:Number(data.size),slug:data.slug,key:key,
             name:String(data.name||data.slug).slice(0,100),parts:[],bytes:0};
        reply('ready',data.id);return
      }
      if(!job||job.id!==data.id)return;
      if(data.op==='part'){
        if(data.seq!==job.parts.length||typeof data.part!=='string'||!/^[a-zA-Z0-9+/]+=*$/.test(data.part)||
           (job.bytes+=data.part.length)>12*1024*1024||job.parts.length>=128)throw Error('图片数据不完整或过大');
        job.parts.push(data.part);
        if(!data.last){reply('next',job.id,job.parts.length);return}
        var done=job;job=null;
        placeItem(sk.getSelectedDocument(),done,done.parts.join(''));
        reply('done',done.id,done.mode==='replace'?'已替换图标':'已插入图标')
      }
    }catch(e){job=null;clearDrag();reply('error',data&&data.id,String(e.message||'操作失败，请重试'))}
  }
  try{
    var url=context.plugin.urlForResourceNamed('panel.html');
    if(!url)throw Error('找不到侧栏文件');
    var conf=WKWebViewConfiguration.alloc().init();
    ctl=conf.userContentController();
    var ident='GBYThiingsDock'+String(NSUUID.UUID().UUIDString()).split('-').join('');
    var factory=MOClassDescription.allocateDescriptionForClassWithName_superclass(ident,NSObject);
    factory.addInstanceMethodWithSelector_function('userContentController:didReceiveScriptMessage:',function(c,msg){
      if(!dead&&msg.frameInfo().isMainFrame()&&web&&web.URL()&&web.URL().isFileURL()&&String(web.URL().path())===String(url.path()))receive(msg.body())
    });
    factory.registerClass();
    bridge=NSClassFromString(ident).new();
    ctl.addScriptMessageHandler_name(bridge,'thiingsView');
    web=WKWebView.alloc().initWithFrame_configuration(shelfFrame(hostWindow.contentView(),false),conf);
    dict.setObject_forKey(web,sessionKey);setSlot(dict,true);
    fiber.onCleanup(function(){if(!dead)clean()});
    attach(hostWindow);timer=setInterval(follow,250);
    web.loadFileURL_allowingReadAccessToURL(url,url.URLByDeletingLastPathComponent());
  }catch(e){clean();ui.alert('无法打开 GBY-Thiings',String(e));fiber.cleanup()}
}
