#include <d3dcompiler.h>
struct MenuScreen {
 ComPtr<ID3D11VertexShader> vs;
 ComPtr<ID3D11PixelShader> ps;
 ComPtr<ID3D11Buffer> constants;
 ComPtr<ID3D11SamplerState> filter;
 ComPtr<ID3D11Texture2D> image;
 ComPtr<ID3D11ShaderResourceView> source;
 ComPtr<ID3D11RenderTargetView> target[2],gpuTarget[2];
 UINT w=0,h=0;
 bool init(ID3D11Device* d,ComPtr<ID3D11Texture2D>* eyes){
  const char shader[]=R"(
   cbuffer Params { float4 rot[3]; float4 proj[2]; float4 extent; };
   struct V {float4 p:SV_Position;float2 uv:TEXCOORD;};
   V vertex(uint id:SV_VertexID){
    V o;
    o.uv=float2(id&1,extent.w>0?(id>>1):1-(id>>1));
    float3 pos=float3((o.uv*2-1)*extent.xy,-1.5);
    pos.y=extent.z-pos.y;
    pos-=float3(rot[0].w,rot[1].w,rot[2].w);
    float4 v=float4(pos.x*rot[0].xyz+pos.y*rot[1].xyz+pos.z*rot[2].xyz,1);
    o.p=float4(dot(proj[0],v),extent.w*dot(proj[1],v),0,-v.z);
    return o;
   }
   Texture2D img;SamplerState smp;
   float4 pixel(V i):SV_Target{return float4(img.Sample(smp,i.uv).rgb,1);}
  )";
  ComPtr<ID3DBlob> a,b;
  if(FAILED(D3DCompile(shader,sizeof(shader)-1,nullptr,nullptr,nullptr,"vertex","vs_5_0",0,0,&a,nullptr))||
     FAILED(D3DCompile(shader,sizeof(shader)-1,nullptr,nullptr,nullptr,"pixel","ps_5_0",0,0,&b,nullptr)))return false;
  D3D11_BUFFER_DESC cb={96,D3D11_USAGE_DEFAULT,D3D11_BIND_CONSTANT_BUFFER};
  D3D11_SAMPLER_DESC samp={};
  samp.Filter=D3D11_FILTER_MIN_MAG_MIP_LINEAR;
  samp.AddressU=samp.AddressV=samp.AddressW=D3D11_TEXTURE_ADDRESS_CLAMP;
  samp.ComparisonFunc=D3D11_COMPARISON_NEVER;
  return SUCCEEDED(d->CreateVertexShader(a->GetBufferPointer(),a->GetBufferSize(),nullptr,&vs))&&
   SUCCEEDED(d->CreatePixelShader(b->GetBufferPointer(),b->GetBufferSize(),nullptr,&ps))&&
   SUCCEEDED(d->CreateBuffer(&cb,nullptr,&constants))&&SUCCEEDED(d->CreateSamplerState(&samp,&filter))&&
   SUCCEEDED(d->CreateRenderTargetView(eyes[0].Get(),nullptr,&target[0]))&&
   SUCCEEDED(d->CreateRenderTargetView(eyes[1].Get(),nullptr,&target[1]));
 }
 bool upload(ID3D11Device* d,ID3D11DeviceContext* ctx,UINT width,UINT height,void* data){
  if(w!=width||h!=height){
   w=width;h=height;
   image.Reset();source.Reset();
   D3D11_TEXTURE2D_DESC desc={w,h,1,1,DXGI_FORMAT_B8G8R8A8_UNORM,{1,0},D3D11_USAGE_DEFAULT,D3D11_BIND_SHADER_RESOURCE};
   if(FAILED(d->CreateTexture2D(&desc,nullptr,&image))||FAILED(d->CreateShaderResourceView(image.Get(),nullptr,&source)))return false;
  }
  ctx->UpdateSubresource(image.Get(),0,nullptr,data,w*4,0);
  return true;
 }
 void draw(ID3D11DeviceContext* ctx,int width,int height,int i,HmdMatrix34_t eye,HmdMatrix44_t projection,bool dash=false,bool gpu=false){
  float params[24]={};
  memcpy(params,&eye,48);memcpy(params+12,&projection,32);
  params[20]=min(1.12f,.85f*w/h);params[21]=params[20]*h/w;
  params[22]=dash?-.24f:0.f;params[23]=gpu?1.f:-1.f;
  ctx->UpdateSubresource(constants.Get(),0,nullptr,params,0,0);
  D3D11_VIEWPORT viewport={0,0,float(width),float(height),0,1};
  ctx->RSSetViewports(1,&viewport);
  float black[]={0,0,0,1};
  if(!dash)ctx->ClearRenderTargetView(target[i].Get(),black);
  ctx->OMSetRenderTargets(1,(gpu?gpuTarget[i]:target[i]).GetAddressOf(),nullptr);
  ctx->VSSetShader(vs.Get(),nullptr,0);
  ctx->VSSetConstantBuffers(0,1,constants.GetAddressOf());
  ctx->PSSetShader(ps.Get(),nullptr,0);
  ctx->PSSetShaderResources(0,1,source.GetAddressOf());
  ctx->PSSetSamplers(0,1,filter.GetAddressOf());
  ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
  ctx->Draw(4,0);
  ctx->OMSetRenderTargets(0,nullptr,nullptr);
  ID3D11ShaderResourceView* empty=nullptr;
  ctx->PSSetShaderResources(0,1,&empty);
 }
};
