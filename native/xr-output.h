#pragma once
#define XR_USE_GRAPHICS_API_D3D11
#define XR_USE_PLATFORM_WIN32
#include <openxr/openxr.h>
#include <openxr/openxr_platform.h>
#include <algorithm>
#include <cstring>

#define XR_OK(call) do{auto result=(call);if(XR_FAILED(result)){fprintf(stderr,"OpenXR %s failed %d\n",#call,int(result));return false;}}while(0)
#include "index-input.h"
struct XrOutput{
 IndexInput input;
 XrInstance instance{};
 XrSystemId system{};
 XrSession session{};
 XrSpace local{},head{};
 XrSwapchain chains[2]{};
 std::vector<XrSwapchainImageD3D11KHR> images[2];
 XrCompositionLayerProjectionView views[2]{};
 XrFrameState frame{XR_TYPE_FRAME_STATE};
 DXGI_FORMAT format{};
 bool running=false,first=true;
 UINT w=0,h=0;
 ComPtr<ID3D11VertexShader> vs;
 ComPtr<ID3D11PixelShader> ps[2];
 ~XrOutput(){for(auto s:input.grip)if(s)xrDestroySpace(s);
  for(auto chain:chains)if(chain)xrDestroySwapchain(chain);
  if(head)xrDestroySpace(head);
  if(local)xrDestroySpace(local);
  if(session)xrDestroySession(session);
  if(input.set)xrDestroyActionSet(input.set);if(instance)xrDestroyInstance(instance);
 }
 bool setup(ComPtr<ID3D11Device>& device,ComPtr<ID3D11DeviceContext>& context,UINT& width,UINT& height){
  XrInstanceCreateInfo ci{XR_TYPE_INSTANCE_CREATE_INFO};
  strcpy_s(ci.applicationInfo.applicationName,"Slow Roads VR");
  strcpy_s(ci.applicationInfo.engineName,"WebGL D3D11");
  ci.applicationInfo.apiVersion=XR_MAKE_VERSION(1,0,0);
  std::vector<const char*> ext{XR_KHR_D3D11_ENABLE_EXTENSION_NAME};input.extensions(ext);
  ci.enabledExtensionCount=uint32_t(ext.size());ci.enabledExtensionNames=ext.data();
  XR_OK(xrCreateInstance(&ci,&instance));
  XrInstanceProperties runtime{XR_TYPE_INSTANCE_PROPERTIES};
  XR_OK(xrGetInstanceProperties(instance,&runtime));
  fprintf(stderr,"OpenXR runtime: %s\n",runtime.runtimeName);
  XrSystemGetInfo info{XR_TYPE_SYSTEM_GET_INFO};
  info.formFactor=XR_FORM_FACTOR_HEAD_MOUNTED_DISPLAY;
  XR_OK(xrGetSystem(instance,&info,&system));
  XrSystemProperties props{XR_TYPE_SYSTEM_PROPERTIES};
  XR_OK(xrGetSystemProperties(instance,system,&props));
  uint32_t count=0;
  XrViewConfigurationView config[2]{{XR_TYPE_VIEW_CONFIGURATION_VIEW},{XR_TYPE_VIEW_CONFIGURATION_VIEW}};
  XR_OK(xrEnumerateViewConfigurationViews(instance,system,XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO,2,&count,config));
  if(count!=2)return false;
  if(!width){
   width=config[0].recommendedImageRectWidth;height=config[0].recommendedImageRectHeight;
   panelSize(props.systemName,width,height);
  }
  w=width=min(width,min(config[0].maxImageRectWidth,config[1].maxImageRectWidth));
  h=height=min(height,min(config[0].maxImageRectHeight,config[1].maxImageRectHeight));
  if(w<384||h<384||w>4096||h>4096)return false;
  PFN_xrGetD3D11GraphicsRequirementsKHR requirements{};
  XR_OK(xrGetInstanceProcAddr(instance,"xrGetD3D11GraphicsRequirementsKHR",reinterpret_cast<PFN_xrVoidFunction*>(&requirements)));
  XrGraphicsRequirementsD3D11KHR req{XR_TYPE_GRAPHICS_REQUIREMENTS_D3D11_KHR};
  XR_OK(requirements(instance,system,&req));
  ComPtr<IDXGIFactory1> factory;
  if(FAILED(CreateDXGIFactory1(IID_PPV_ARGS(&factory))))return false;
  ComPtr<IDXGIAdapter1> gpu;
  for(UINT i=0;;i++){
   if(FAILED(factory->EnumAdapters1(i,gpu.ReleaseAndGetAddressOf())))return false;
   DXGI_ADAPTER_DESC1 desc{};gpu->GetDesc1(&desc);
   if(!memcmp(&desc.AdapterLuid,&req.adapterLuid,sizeof(LUID)))break;
  }
  D3D_FEATURE_LEVEL level;
  const D3D_FEATURE_LEVEL levels[]={D3D_FEATURE_LEVEL_11_1,D3D_FEATURE_LEVEL_11_0};
  if(FAILED(D3D11CreateDevice(gpu.Get(),D3D_DRIVER_TYPE_UNKNOWN,nullptr,D3D11_CREATE_DEVICE_BGRA_SUPPORT,levels,2,D3D11_SDK_VERSION,&device,&level,&context))||level<req.minFeatureLevel)return false;
  XrGraphicsBindingD3D11KHR binding{XR_TYPE_GRAPHICS_BINDING_D3D11_KHR};
  binding.device=device.Get();
  XrSessionCreateInfo sessionInfo{XR_TYPE_SESSION_CREATE_INFO};
  sessionInfo.systemId=system;sessionInfo.next=&binding;
  XR_OK(xrCreateSession(instance,&sessionInfo,&session));
  XrReferenceSpaceCreateInfo space{XR_TYPE_REFERENCE_SPACE_CREATE_INFO};
  space.poseInReferenceSpace.orientation.w=1;
  space.referenceSpaceType=XR_REFERENCE_SPACE_TYPE_LOCAL;
  XR_OK(xrCreateReferenceSpace(session,&space,&local));
  space.referenceSpaceType=XR_REFERENCE_SPACE_TYPE_VIEW;
  XR_OK(xrCreateReferenceSpace(session,&space,&head));
  if(!input.setup(instance,session))fprintf(stderr,"Motion unavailable, using gamepad\n"); XR_OK(xrEnumerateSwapchainFormats(session,0,&count,nullptr));
  std::vector<int64_t> formats(count);
  XR_OK(xrEnumerateSwapchainFormats(session,count,&count,formats.data()));
  for(auto f:{DXGI_FORMAT_B8G8R8A8_UNORM_SRGB,DXGI_FORMAT_R8G8B8A8_UNORM_SRGB,DXGI_FORMAT_B8G8R8A8_UNORM,DXGI_FORMAT_R8G8B8A8_UNORM})
   if(std::find(formats.begin(),formats.end(),f)!=formats.end()){format=f;break;}
  if(!format)return false;
  for(int i=0;i<2;i++){
   XrSwapchainCreateInfo chain{XR_TYPE_SWAPCHAIN_CREATE_INFO};
   chain.usageFlags=XR_SWAPCHAIN_USAGE_COLOR_ATTACHMENT_BIT|XR_SWAPCHAIN_USAGE_TRANSFER_DST_BIT;
   chain.format=format;chain.width=w;chain.height=h;
   chain.mipCount=chain.arraySize=chain.faceCount=chain.sampleCount=1;
   XR_OK(xrCreateSwapchain(session,&chain,&chains[i]));
   XR_OK(xrEnumerateSwapchainImages(chains[i],0,&count,nullptr));
   images[i].resize(count,{XR_TYPE_SWAPCHAIN_IMAGE_D3D11_KHR});
   XR_OK(xrEnumerateSwapchainImages(chains[i],count,&count,reinterpret_cast<XrSwapchainImageBaseHeader*>(images[i].data())));
   views[i]={XR_TYPE_COMPOSITION_LAYER_PROJECTION_VIEW};
   views[i].subImage.swapchain=chains[i];
   views[i].subImage.imageRect.extent={int(w),int(h)};
  }
  fprintf(stderr,"OpenXR stereo swapchains %ux%u format %d\n",w,h,int(format));
  return shaders(device.Get());
 }
 static HmdMatrix34_t matrix(XrPosef p){
  auto [x,y,z,q]=p.orientation;
  return {{{1-2*(y*y+z*z),2*(x*y-z*q),2*(x*z+y*q),p.position.x},
           {2*(x*y+z*q),1-2*(x*x+z*z),2*(y*z-x*q),p.position.y},
           {2*(x*z-y*q),2*(y*z+x*q),1-2*(x*x+y*y),p.position.z}}};
 }
 static HmdMatrix44_t projection(XrFovf f){
  float l=tanf(f.angleLeft),r=tanf(f.angleRight),u=tanf(f.angleUp),d=tanf(f.angleDown);
  return {{{2/(r-l),0,(r+l)/(r-l),0},{0,2/(u-d),(u+d)/(u-d),0},{0,0,-1,-.1f},{0,0,-1,0}}};
 }
 bool end(bool visible){
  XrCompositionLayerProjection layer{XR_TYPE_COMPOSITION_LAYER_PROJECTION};
  layer.space=local;layer.viewCount=2;layer.views=views;
  const auto* ptr=reinterpret_cast<const XrCompositionLayerBaseHeader*>(&layer);
  XrFrameEndInfo info{XR_TYPE_FRAME_END_INFO};
  info.displayTime=frame.predictedDisplayTime;
  info.environmentBlendMode=XR_ENVIRONMENT_BLEND_MODE_OPAQUE;
  info.layerCount=visible?1:0;info.layers=visible?&ptr:nullptr;
  XR_OK(xrEndFrame(session,&info));
  if(visible&&first){first=false;fprintf(stderr,"OpenXR first stereo frame accepted\n");}
  return true;
 }
 template<class Packet> bool next(Packet& p){
  for(;;){
   XrEventDataBuffer event{XR_TYPE_EVENT_DATA_BUFFER};
   for(;;){
    auto code=xrPollEvent(instance,&event);
    if(code==XR_EVENT_UNAVAILABLE)break;
    if(XR_FAILED(code)||event.type==XR_TYPE_EVENT_DATA_INSTANCE_LOSS_PENDING)return false;
    if(event.type==XR_TYPE_EVENT_DATA_INTERACTION_PROFILE_CHANGED)input.refresh=true;
    if(event.type==XR_TYPE_EVENT_DATA_SESSION_STATE_CHANGED){
     auto state=reinterpret_cast<XrEventDataSessionStateChanged*>(&event)->state;
     fprintf(stderr,"OpenXR state %d\n",int(state));
     if(state==XR_SESSION_STATE_READY&&!running){
      XrSessionBeginInfo begin{XR_TYPE_SESSION_BEGIN_INFO};
      begin.primaryViewConfigurationType=XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO;
      XR_OK(xrBeginSession(session,&begin));running=true;
     }
     if(state==XR_SESSION_STATE_STOPPING&&running){XR_OK(xrEndSession(session));running=false;}
     if(state==XR_SESSION_STATE_EXITING||state==XR_SESSION_STATE_LOSS_PENDING)return false;
    }
    event={XR_TYPE_EVENT_DATA_BUFFER};
   }
   if(!running||!frame.shouldRender){
    HANDLE pipe=GetStdHandle(STD_INPUT_HANDLE);
    if(GetFileType(pipe)==FILE_TYPE_PIPE&&!PeekNamedPipe(pipe,nullptr,0,nullptr,nullptr,nullptr))return false;
   }
   if(!running){Sleep(10);continue;}
   XrFrameWaitInfo wait{XR_TYPE_FRAME_WAIT_INFO};
   XR_OK(xrWaitFrame(session,&wait,&frame));
   XrFrameBeginInfo begin{XR_TYPE_FRAME_BEGIN_INFO};
   XR_OK(xrBeginFrame(session,&begin));
   if(!frame.shouldRender){if(!end(false))return false;continue;}
   XrSpaceLocation loc{XR_TYPE_SPACE_LOCATION};
   XR_OK(xrLocateSpace(head,local,frame.predictedDisplayTime,&loc));
   XrViewLocateInfo li{XR_TYPE_VIEW_LOCATE_INFO};
   li.viewConfigurationType=XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO;
   li.displayTime=frame.predictedDisplayTime;li.space=local;
   XrViewState state{XR_TYPE_VIEW_STATE};
   XrView eyes[2]{{XR_TYPE_VIEW},{XR_TYPE_VIEW}};uint32_t count=0;
   XR_OK(xrLocateViews(session,&li,&state,2,&count,eyes));
   if(count!=2||!(loc.locationFlags&XR_SPACE_LOCATION_ORIENTATION_VALID_BIT)||!(state.viewStateFlags&XR_VIEW_STATE_ORIENTATION_VALID_BIT)){
    if(!end(false))return false;continue;
   }
   p.head=matrix(loc.pose);input.sample(session,local,frame.predictedDisplayTime,p.controllers,p.extra);
   for(int i=0;i<2;i++){
    views[i].pose=eyes[i].pose;views[i].fov=eyes[i].fov;
    const auto world=matrix(eyes[i].pose);
    auto& eye=p.eyes[i];eye={};
    for(int row=0;row<3;row++)for(int col=0;col<4;col++)for(int k=0;k<3;k++)
     eye.m[row][col]+=p.head.m[k][row]*(world.m[k][col]-(col==3?p.head.m[k][3]:0.f));
    p.proj[i]=projection(eyes[i].fov);
   }
   return true;
  }
 }
 bool shaders(ID3D11Device* dev){
  const char code[]=R"(
   Texture2D<float4> img;
   float4 vertex(uint id:SV_VertexID):SV_Position{
     return float4(id==1?3:-1,id==2?-3:1,0,1);
   }
   float4 sampleImage(int2 pos){
    float3 c=img.Load(int3(pos,0)).rgb;
    float3 lin=lerp(c/12.92,pow((c+.055)/1.055,2.4),step(.04045,c));
    return float4(lin,1);
   }
   float4 upright(float4 p:SV_Position):SV_Target{return sampleImage(int2(p.xy));}
   float4 flipped(float4 p:SV_Position):SV_Target{
    uint w,h;img.GetDimensions(w,h);
    return sampleImage(int2(int(p.x),int(h)-1-int(p.y)));
   }
  )";
  ComPtr<ID3DBlob> blob;
  if(FAILED(D3DCompile(code,sizeof(code)-1,nullptr,nullptr,nullptr,"vertex","vs_5_0",0,0,&blob,nullptr))||
     FAILED(dev->CreateVertexShader(blob->GetBufferPointer(),blob->GetBufferSize(),nullptr,&vs)))return false;
  for(int i=0;i<2;i++){
   blob.Reset();
   if(FAILED(D3DCompile(code,sizeof(code)-1,nullptr,nullptr,nullptr,i?"flipped":"upright","ps_5_0",0,0,&blob,nullptr))||
      FAILED(dev->CreatePixelShader(blob->GetBufferPointer(),blob->GetBufferSize(),nullptr,&ps[i])))return false;
  }
  return true;
 }
 bool submit(int i,ID3D11Device* d,ID3D11DeviceContext* ctx,ID3D11Texture2D* src,bool flip){
  uint32_t index;
  XrSwapchainImageAcquireInfo acq{XR_TYPE_SWAPCHAIN_IMAGE_ACQUIRE_INFO};
  XR_OK(xrAcquireSwapchainImage(chains[i],&acq,&index));
  XrSwapchainImageWaitInfo wait{XR_TYPE_SWAPCHAIN_IMAGE_WAIT_INFO};
  wait.timeout=XR_INFINITE_DURATION;
  XR_OK(xrWaitSwapchainImage(chains[i],&wait));
  auto dst=images[i][index].texture;
  D3D11_TEXTURE2D_DESC desc{};src->GetDesc(&desc);
  if(!flip&&((desc.Format==DXGI_FORMAT_B8G8R8A8_UNORM&&format==DXGI_FORMAT_B8G8R8A8_UNORM_SRGB)||
             (desc.Format==DXGI_FORMAT_R8G8B8A8_UNORM&&format==DXGI_FORMAT_R8G8B8A8_UNORM_SRGB))){
   ctx->CopyResource(dst,src);
  }else{
   ComPtr<ID3D11ShaderResourceView> source;
   ComPtr<ID3D11RenderTargetView> target;
   D3D11_RENDER_TARGET_VIEW_DESC view{};view.Format=format;view.ViewDimension=D3D11_RTV_DIMENSION_TEXTURE2D;
   if(FAILED(d->CreateShaderResourceView(src,nullptr,&source))||FAILED(d->CreateRenderTargetView(dst,&view,&target)))return false;
   D3D11_VIEWPORT viewport={0,0,float(w),float(h),0,1};
   ctx->RSSetViewports(1,&viewport);
   ctx->OMSetRenderTargets(1,target.GetAddressOf(),nullptr);
   ctx->VSSetShader(vs.Get(),nullptr,0);
   ctx->PSSetShader(ps[flip?1:0].Get(),nullptr,0);
   ctx->PSSetShaderResources(0,1,source.GetAddressOf());
   ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
   ctx->Draw(3,0);
   ctx->OMSetRenderTargets(0,nullptr,nullptr);
   ID3D11ShaderResourceView* empty=nullptr;ctx->PSSetShaderResources(0,1,&empty);
  }
  XrSwapchainImageReleaseInfo release{XR_TYPE_SWAPCHAIN_IMAGE_RELEASE_INFO};
  XR_OK(xrReleaseSwapchainImage(chains[i],&release));
  return true;
 }
};
